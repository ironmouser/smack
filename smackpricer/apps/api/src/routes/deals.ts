import crypto from 'node:crypto';
import { Hono } from 'hono';
import { pool } from '../lib/db.js';
import { requireAuth, type AuthVariables } from '../lib/auth.js';
import { checkRateLimit } from '../lib/rateLimit.js';
import { analyzeShelfTagPhoto, type SmackLevel } from '../lib/gemini.js';
import { uploadImageToS3 } from '../lib/s3.js';
import { formatLikePushMessage, sendExpoPush } from '../lib/pushTemplates.js';

export const dealRoutes = new Hono<{ Variables: AuthVariables }>();
dealRoutes.use('*', requireAuth);

async function fetchNearbyStores100m(lat: number, lng: number) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY ?? '';
  if (!apiKey) return [];

  const url = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json');
  url.searchParams.set('location', `${lat},${lng}`);
  url.searchParams.set('radius', '100');
  url.searchParams.set('type', 'store');
  url.searchParams.set('key', apiKey);

  const res = await fetch(url.toString());
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{ name?: string; place_id?: string; vicinity?: string }>;
  };

  return (data.results ?? []).slice(0, 8).map((r) => ({
    place_id: r.place_id ?? '',
    name: r.name ?? 'Nearby Store',
    vicinity: r.vicinity ?? '',
  }));
}

/** POST /api/deals/nearby-stores: 100m Google Places Nearby Search. */
dealRoutes.post('/nearby-stores', async (c) => {
  const { lat, lng } = await c.req.json<{ lat?: number; lng?: number }>();
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return c.json({ stores: [] });
  }
  const stores = await fetchNearbyStores100m(lat, lng);
  return c.json({ stores });
});

/** Pipeline B: POST /api/deals/upload (Gemini 2.5 Flash Vision gate + AWS S3). */
dealRoutes.post('/upload', async (c) => {
  const userId = c.get('userId');
  const rl = await checkRateLimit(userId, 'upload');
  if (!rl.allowed) {
    return c.json({ error: 'Rate limit exceeded (10 uploads/hr)' }, 429);
  }

  const {
    image_base64,
    mime_type = 'image/jpeg',
    store_name = 'Local Store',
    lat = null,
    lng = null,
    smack_level = 'Spicy',
    is_private = false,
  } = await c.req.json<{
    image_base64?: string;
    mime_type?: string;
    store_name?: string;
    lat?: number | null;
    lng?: number | null;
    smack_level?: SmackLevel;
    is_private?: boolean;
  }>();

  if (!image_base64 || typeof image_base64 !== 'string') {
    return c.json({ error: 'image_base64 is required' }, 400);
  }

  if (!is_private) {
    const { rows } = await pool.query(
      `SELECT accepted_ugc_terms FROM public.users WHERE id = $1`,
      [userId],
    );
    if (!rows[0]?.accepted_ugc_terms) {
      return c.json({ error: 'UGC Terms acceptance required' }, 403);
    }
  }

  const extraction = await analyzeShelfTagPhoto({
    imageBase64: image_base64,
    mimeType: mime_type,
    smackLevel: smack_level,
    storeName: store_name,
  });

  if (extraction.is_nsfw || extraction.contains_pii_or_faces) {
    return c.json(
      {
        published: false,
        rejected_reason: extraction.is_nsfw ? 'nsfw' : 'pii_or_faces',
        smack_comment:
          extraction.smack_comment ||
          'Whoa—keep faces, personal info, and anything sketchy out of the shot.',
      },
      400,
    );
  }

  if (
    !extraction.is_retail_product ||
    !extraction.has_visible_price ||
    extraction.sale_price == null
  ) {
    return c.json({
      published: false,
      rejected_reason: 'not_retail_or_no_price',
      smack_comment: extraction.smack_comment,
    });
  }

  // Upload verified photo to AWS S3
  const ext = mime_type === 'image/png' ? 'png' : 'jpg';
  const s3Key = `deals/${userId}/${crypto.randomUUID()}.${ext}`;
  const bytes = Buffer.from(image_base64, 'base64');
  const photoUrl = await uploadImageToS3({
    key: s3Key,
    bytes,
    contentType: mime_type,
  });

  const hasCoords = typeof lat === 'number' && typeof lng === 'number';
  const status = is_private || !hasCoords ? 'private' : 'active';
  const pointLng = hasCoords ? lng : 0;
  const pointLat = hasCoords ? lat : 0;

  const { rows } = await pool.query(
    `INSERT INTO public.local_deals
      (user_id, product_name, brand, model_sku, category, sale_price, store_name, location, photo_url, initial_smack, status)
     VALUES
      ($1, $2, $3, $4, $5, $6, $7, ST_SetSRID(ST_MakePoint($8, $9), 4326)::geography, $10, $11, $12)
     RETURNING *`,
    [
      userId,
      extraction.product_name ?? 'Local Deal',
      extraction.brand,
      extraction.model_sku,
      extraction.category ?? 'General',
      extraction.sale_price,
      store_name,
      pointLng,
      pointLat,
      photoUrl,
      extraction.smack_comment,
      status,
    ],
  );

  return c.json({
    published: status === 'active',
    deal: rows[0],
    smack_comment: extraction.smack_comment,
  });
});

/** POST /api/deals/interact: Like (with push), Report (<24h webhook), Block. */
dealRoutes.post('/interact', async (c) => {
  const userId = c.get('userId');
  const { action, deal_id, target_user_id, reason = null } = await c.req.json<{
    action?: 'like' | 'report' | 'block';
    deal_id?: string;
    target_user_id?: string;
    reason?: string | null;
  }>();

  if (!action) return c.json({ error: 'action is required' }, 400);

  if (action === 'like') {
    await pool.query(
      `INSERT INTO public.deal_likes (deal_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [deal_id, userId],
    );

    const { rows } = await pool.query(
      `SELECT d.user_id, d.product_name, d.store_name, d.likes_count, u.push_token, u.smack_level
       FROM public.local_deals d
       JOIN public.users u ON u.id = d.user_id
       WHERE d.id = $1`,
      [deal_id],
    );

    const deal = rows[0];
    if (deal && deal.user_id !== userId && deal.push_token) {
      const msg = formatLikePushMessage(
        (deal.smack_level as SmackLevel) ?? 'Spicy',
        deal.product_name,
        deal.store_name,
        deal.likes_count ?? 1,
      );
      await sendExpoPush(deal.push_token, 'SmackPricer Deal Liked', msg);
    }

    return c.json({ ok: true, action: 'like' });
  }

  if (action === 'report') {
    await pool.query(
      `INSERT INTO public.deal_reports (deal_id, reporter_id, reason)
       VALUES ($1, $2, $3) ON CONFLICT (deal_id, reporter_id) DO NOTHING`,
      [deal_id, userId, reason],
    );

    const webhookUrl = process.env.ADMIN_REPORT_WEBHOOK_URL;
    if (webhookUrl) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'deal_reported',
          deal_id,
          reporter_id: userId,
          reason,
          reported_at: new Date().toISOString(),
        }),
      }).catch((e) => console.warn('Admin webhook failed:', e));
    }

    return c.json({ ok: true, action: 'report' });
  }

  if (action === 'block') {
    if (!target_user_id) return c.json({ error: 'target_user_id required' }, 400);
    await pool.query(
      `INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [userId, target_user_id],
    );
    return c.json({ ok: true, action: 'block' });
  }

  return c.json({ error: 'Unknown action' }, 400);
});
