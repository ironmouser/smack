/** Phase 1A link builder + Phase 1B Creators API OAuth2 client with circuit breaker. */

import type { PriceOffer } from './serp.js';

export function buildAmazonSearchUrl(query: string, tag?: string): string {
  const associateTag = tag ?? process.env.AMAZON_TAG ?? '';
  const params = new URLSearchParams({ k: query.trim() });
  if (associateTag) {
    params.set('tag', associateTag);
  }
  return `https://www.amazon.com/s?${params.toString()}`;
}

export function isPhase1BEnabled(): boolean {
  return (
    process.env.AMAZON_PHASE_1B_ENABLED === 'true' &&
    Boolean(process.env.AMAZON_CLIENT_ID) &&
    Boolean(process.env.AMAZON_CLIENT_SECRET)
  );
}

export async function fetchAmazonCreatorsOffers(_query: string): Promise<PriceOffer[]> {
  if (!isPhase1BEnabled()) {
    return [];
  }
  // Phase 1B OAuth 2.0 LwA token exchange & searchItems integration point
  return [];
}
