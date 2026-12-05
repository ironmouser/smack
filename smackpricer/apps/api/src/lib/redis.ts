import { Redis } from 'ioredis';
import type { PriceOffer } from './serp.js';
import type { SmackVariants } from './gemini.js';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 2,
  lazyConnect: true,
});

export const PRICE_CACHE_TTL_SECONDS = 6 * 60 * 60; // 6 hours

export interface CachedPriceEntry {
  top_3_offers: PriceOffer[];
  smack_variants: SmackVariants;
  fetched_at: string;
}

export async function getPriceCache(normalizedQuery: string): Promise<CachedPriceEntry | null> {
  try {
    const raw = await redis.get(`price_cache:${normalizedQuery}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedPriceEntry;
  } catch {
    return null;
  }
}

export async function setPriceCache(
  normalizedQuery: string,
  entry: CachedPriceEntry,
): Promise<void> {
  try {
    await redis.set(
      `price_cache:${normalizedQuery}`,
      JSON.stringify(entry),
      'EX',
      PRICE_CACHE_TTL_SECONDS,
    );
  } catch (err) {
    console.warn('Redis price_cache write failed:', err);
  }
}
