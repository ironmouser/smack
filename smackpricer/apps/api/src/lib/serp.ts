/** Serper Google Shopping SERP API client. */

import { wrapAffiliateUrl } from './affiliate.js';

const SERPER_SHOPPING_URL = 'https://google.serper.dev/shopping';

export interface PriceOffer {
  merchant: string;
  title: string;
  price: number;
  shipping: number;
  total_price: number;
  affiliate_url: string;
  source: 'serper' | 'amazon_creators' | 'local';
  image_url?: string;
  fetched_at: string;
}

export function normalizeQuery(query: string): string {
  return query
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ');
}

function parsePriceNumber(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string') return Number.POSITIVE_INFINITY;
  const match = raw.replace(/,/g, '').match(/\d+(\.\d+)?/);
  return match ? parseFloat(match[0]) : Number.POSITIVE_INFINITY;
}

function parseShippingNumber(raw: unknown): number {
  if (typeof raw !== 'string') return 0;
  if (/free/i.test(raw)) return 0;
  const parsed = parsePriceNumber(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Fetch Google Shopping results via Serper and return Top 3 sorted by lowest total_price. */
export async function fetchSerperTop3(query: string): Promise<PriceOffer[]> {
  const apiKey = process.env.SERP_API_KEY ?? '';
  if (!apiKey) {
    throw new Error('Missing SERP_API_KEY');
  }

  const res = await fetch(SERPER_SHOPPING_URL, {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: query, num: 10, gl: 'us', hl: 'en' }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Serper API ${res.status}: ${errText}`);
  }

  const data = (await res.json()) as { shopping?: Record<string, unknown>[] };
  const items = Array.isArray(data?.shopping) ? data.shopping : [];
  const nowIso = new Date().toISOString();

  return items
    .map((item): PriceOffer | null => {
      const price = parsePriceNumber(item.price);
      if (!Number.isFinite(price)) return null;
      const shipping = parseShippingNumber(item.delivery);
      const rawUrl = typeof item.link === 'string' ? item.link : '';
      if (!rawUrl) return null;

      return {
        merchant: String(item.source ?? 'Online Retailer'),
        title: String(item.title ?? query),
        price,
        shipping,
        total_price: Number((price + shipping).toFixed(2)),
        affiliate_url: wrapAffiliateUrl(rawUrl),
        source: 'serper',
        image_url: typeof item.imageUrl === 'string' ? item.imageUrl : undefined,
        fetched_at: nowIso,
      };
    })
    .filter((o): o is PriceOffer => o !== null)
    .sort((a, b) => a.total_price - b.total_price)
    .slice(0, 3);
}
