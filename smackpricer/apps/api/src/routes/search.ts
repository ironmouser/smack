import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { pool } from '../lib/db.js';
import { getPriceCache, setPriceCache } from '../lib/redis.js';
import { requireAuth, type AuthVariables } from '../lib/auth.js';
import { checkRateLimit } from '../lib/rateLimit.js';
import { fetchSerperTop3, normalizeQuery, type PriceOffer } from '../lib/serp.js';
import { buildAmazonSearchUrl, fetchAmazonCreatorsOffers } from '../lib/amazon.js';
import { generateSmackVariants, type SmackLevel } from '../lib/gemini.js';

export const searchRoutes = new Hono<{ Variables: AuthVariables }>();
searchRoutes.use('*', requireAuth);

interface LocalDealRow {
  id: string;
  user_id: string;
  product_name: string;
  brand: string | null;
  model_sku: string | null;
  category: string;
  sale_price: number;
  store_name: string;
  photo_url: string;
  initial_smack: string;
  likes_count: number;
  distance_meters: number;
  similarity_score: number;
}

function classifyLocalDeals(deals: LocalDealRow[], normalizedQuery: string) {
  const exactLocal: LocalDealRow[] = [];
  const substituteLocal: LocalDealRow[] = [];

  for (const deal of deals) {
    const skuMatch =
      Boolean(deal.model_sku) &&
      normalizedQuery.includes(deal.model_sku!.toLowerCase().trim());
    if (skuMatch || deal.similarity_score >= 0.65) {
      exactLocal.push(deal);
    } else {
      substituteLocal.push(deal);
    }
  }
  return { exactLocal, substituteLocal };
}

/** Pipeline A1: POST /api/search/fast (<250ms PostGIS + Redis price_cache). */
searchRoutes.post('/fast', async (c) => {
  const userId = c.get('userId');
  const rl = await checkRateLimit(userId, 'search');
  if (!rl.allowed) {
    return c.json({ error: 'Rate limit exceeded (25 searches/hr)' }, 429);
  }

  const { query, lat = null, lng = null, smack_level = null } = await c.req.json<{
    query?: string;
    lat?: number | null;
    lng?: number | null;
    smack_level?: SmackLevel | null;
  }>();

  if (!query || typeof query !== 'string' || !query.trim()) {
    return c.json({ error: 'query is required' }, 400);
  }

  const normalized = normalizeQuery(query);

  const [userRes, cacheRow, localRes, sponsoredRes] = await Promise.all([
    pool.query(
      `SELECT smack_level, is_smack_pass, hide_sponsored FROM public.users WHERE id = $1`,
      [userId],
    ),
    getPriceCache(normalized),
    typeof lat === 'number' && typeof lng === 'number'
      ? pool.query<LocalDealRow>(
          `SELECT * FROM public.search_local_deals($1, $2, $3, 24140, $4)`,
          [query, lat, lng, userId],
        )
      : Promise.resolve({ rows: [] as LocalDealRow[] }),
    pool.query(
      `SELECT id, advertiser_name, product_title, price, destination_url, category_keywords
       FROM public.sponsored_deals WHERE active = TRUE LIMIT 3`,
    ),
  ]);

  const { exactLocal, substituteLocal } = classifyLocalDeals(localRes.rows, normalized);

  if (!cacheRow) {
    return c.json({
      cache_hit: false,
      normalized_query: normalized,
      exact_local: exactLocal,
      substitute_local: substituteLocal[0] ?? null,
      top_3_offers: [],
      smack_text: null,
    });
  }

  const exactAsOffers: PriceOffer[] = exactLocal.map((d) => ({
    merchant: `${d.store_name} (Local)`,
    title: d.product_name,
    price: Number(d.sale_price),
    shipping: 0,
    total_price: Number(d.sale_price),
    affiliate_url: '',
    source: 'local',
    image_url: d.photo_url,
    fetched_at: new Date().toISOString(),
  }));

  const mergedTop3 = [...cacheRow.top_3_offers, ...exactAsOffers]
    .sort((a, b) => a.total_price - b.total_price)
    .slice(0, 3);

  const lowestExact = mergedTop3[0]?.total_price ?? Number.POSITIVE_INFINITY;
  const slot4 =
    substituteLocal.find((d) => Number(d.sale_price) < lowestExact) ??
    substituteLocal[0] ??
    null;

  const userRow = userRes.rows[0];
  const hideSponsored = Boolean(userRow?.is_smack_pass && userRow?.hide_sponsored);
  const slot5 = hideSponsored ? null : (sponsoredRes.rows[0] ?? null);

  const effectiveTier = ((smack_level ?? userRow?.smack_level ?? 'Spicy') as SmackLevel);
  const smackText =
    cacheRow.smack_variants?.[effectiveTier] ?? cacheRow.smack_variants?.Spicy ?? null;

  return c.json({
    cache_hit: true,
    normalized_query: normalized,
    top_3_offers: mergedTop3,
    amazon_search_url: buildAmazonSearchUrl(query),
    exact_local: exactLocal,
    substitute_local: slot4,
    sponsored_deal: slot5,
    smack_text: smackText,
  });
});

/** Pipeline A2: POST /api/search/live (Serper/Amazon Beat 2 -> Gemini Flash-Lite Beat 3 SSE). */
searchRoutes.post('/live', async (c) => {
  const userId = c.get('userId');
  const rl = await checkRateLimit(userId, 'search');
  if (!rl.allowed) {
    return c.json({ error: 'Rate limit exceeded (25 searches/hr)' }, 429);
  }

  const {
    query,
    smack_level = 'Spicy',
    local_deal_context = null,
    sponsored_context = null,
    stream = true,
  } = await c.req.json<{
    query?: string;
    smack_level?: SmackLevel;
    local_deal_context?: string | null;
    sponsored_context?: string | null;
    stream?: boolean;
  }>();

  if (!query || typeof query !== 'string' || !query.trim()) {
    return c.json({ error: 'query is required' }, 400);
  }

  const normalized = normalizeQuery(query);
  const tier: SmackLevel = smack_level || 'Spicy';
  const amazonSearchUrl = buildAmazonSearchUrl(query);

  const resolveOffers = async () => {
    const [serperOffers, amazonOffers] = await Promise.all([
      fetchSerperTop3(query).catch(() => []),
      fetchAmazonCreatorsOffers(query).catch(() => []),
    ]);
    return [...serperOffers, ...amazonOffers]
      .sort((a, b) => a.total_price - b.total_price)
      .slice(0, 3);
  };

  const formatTop3Summary = (offers: PriceOffer[]) =>
    offers.length > 0
      ? offers.map((o) => `${o.merchant}: $${o.total_price.toFixed(2)}`).join(', ')
      : 'None found';

  if (!stream) {
    const top3 = await resolveOffers();
    const smackVariants = await generateSmackVariants({
      query,
      top3Summary: formatTop3Summary(top3),
      wildcardSummary: local_deal_context,
      sponsoredSummary: sponsored_context,
    });

    await setPriceCache(normalized, {
      top_3_offers: top3,
      smack_variants: smackVariants,
      fetched_at: new Date().toISOString(),
    });

    return c.json({
      normalized_query: normalized,
      top_3_offers: top3,
      amazon_search_url: amazonSearchUrl,
      smack_text: smackVariants[tier] ?? smackVariants.Spicy,
      smack_variants: smackVariants,
    });
  }

  return streamSSE(c, async (sse) => {
    try {
      const top3 = await resolveOffers();

      await sse.writeSSE({
        event: 'prices',
        data: JSON.stringify({
          normalized_query: normalized,
          top_3_offers: top3,
          amazon_search_url: amazonSearchUrl,
        }),
      });

      const smackVariants = await generateSmackVariants({
        query,
        top3Summary: formatTop3Summary(top3),
        wildcardSummary: local_deal_context,
        sponsoredSummary: sponsored_context,
      });

      await setPriceCache(normalized, {
        top_3_offers: top3,
        smack_variants: smackVariants,
        fetched_at: new Date().toISOString(),
      });

      await sse.writeSSE({
        event: 'roast',
        data: JSON.stringify({
          smack_text: smackVariants[tier] ?? smackVariants.Spicy,
          smack_variants: smackVariants,
        }),
      });
    } catch (err) {
      await sse.writeSSE({
        event: 'error',
        data: JSON.stringify({ error: String(err) }),
      });
    }
  });
});
