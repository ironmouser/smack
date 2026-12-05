import { useState, useCallback, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import {
  formatTimeoutFallback,
  pickPreSmack,
  type SmackTier,
} from '../constants/smackTemplates';
import {
  API_BASE_URL,
  apiRequest,
  ensureAnonymousSession,
  getStoredJwt,
} from '../lib/api';

export interface PriceOffer {
  merchant: string;
  title: string;
  price: number;
  shipping: number;
  total_price: number;
  affiliate_url: string;
  source: 'serper' | 'amazon_creators' | 'local';
  image_url?: string;
}

export interface LocalDeal {
  id: string;
  user_id: string;
  product_name: string;
  sale_price: number;
  store_name: string;
  photo_url: string;
  initial_smack: string;
  likes_count: number;
  distance_meters: number;
}

export interface SponsoredDeal {
  id: string;
  advertiser_name: string;
  product_title: string;
  price: number;
  destination_url: string;
}

export interface ProgressiveSearchState {
  query: string;
  beat: 0 | 1 | 2 | 3;
  offers: PriceOffer[];
  localWildcard: LocalDeal | null;
  sponsoredDeal: SponsoredDeal | null;
  smackText: string | null;
  isLiveSmack: boolean;
  clapBackOpen: boolean;
  isLoadingPrices: boolean;
  error: string | null;
}

interface FastResponse {
  cache_hit: boolean;
  top_3_offers: PriceOffer[];
  exact_local: LocalDeal[];
  substitute_local: LocalDeal | null;
  sponsored_deal?: SponsoredDeal | null;
  smack_text: string | null;
}

function streamSearchLive(params: {
  jwt: string;
  query: string;
  tier: SmackTier;
  onPrices: (offers: PriceOffer[]) => void;
  onRoast: (smackText: string) => void;
  onError: (msg: string) => void;
}) {
  return new Promise<void>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/api/search/live`);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Authorization', `Bearer ${params.jwt}`);

    let cursor = 0;

    const processChunk = (text: string) => {
      const blocks = text.split('\n\n');
      for (const block of blocks) {
        if (!block.trim()) continue;
        const eventMatch = block.match(/^event:\s*(.+)$/m);
        const dataMatch = block.match(/^data:\s*(.+)$/m);
        if (!eventMatch || !dataMatch) continue;

        const eventName = eventMatch[1].trim();
        try {
          const payload = JSON.parse(dataMatch[1]);
          if (eventName === 'prices') {
            params.onPrices(payload.top_3_offers ?? []);
          } else if (eventName === 'roast') {
            params.onRoast(payload.smack_text ?? '');
          } else if (eventName === 'error') {
            params.onError(payload.error ?? 'Search failed');
          }
        } catch {
          // Ignore partial SSE JSON frames until complete
        }
      }
    };

    xhr.onprogress = () => {
      const next = xhr.responseText.slice(cursor);
      const lastDelim = next.lastIndexOf('\n\n');
      if (lastDelim !== -1) {
        const complete = next.slice(0, lastDelim + 2);
        cursor += lastDelim + 2;
        processChunk(complete);
      }
    };

    xhr.onload = () => {
      const remaining = xhr.responseText.slice(cursor);
      if (remaining) processChunk(remaining);
      resolve();
    };

    xhr.onerror = () => {
      params.onError('Network error during live search');
      resolve();
    };

    xhr.send(
      JSON.stringify({
        query: params.query,
        smack_level: params.tier,
        stream: true,
      }),
    );
  });
}

/** Orchestrates parallel /api/search/fast + streaming /api/search/live 3-beat progressive UX. */
export function useProgressiveSearch(tier: SmackTier) {
  const [state, setState] = useState<ProgressiveSearchState>({
    query: '',
    beat: 0,
    offers: [],
    localWildcard: null,
    sponsoredDeal: null,
    smackText: null,
    isLiveSmack: false,
    clapBackOpen: false,
    isLoadingPrices: false,
    error: null,
  });

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchIdRef = useRef(0);

  const search = useCallback(
    async (rawQuery: string, coords?: { lat: number; lng: number } | null) => {
      const query = rawQuery.trim();
      if (!query) return;

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      const currentId = ++searchIdRef.current;

      setState({
        query,
        beat: 1,
        offers: [],
        localWildcard: null,
        sponsoredDeal: null,
        smackText: pickPreSmack(tier),
        isLiveSmack: false,
        clapBackOpen: false,
        isLoadingPrices: true,
        error: null,
      });

      let jwt = await getStoredJwt();
      if (!jwt) {
        const session = await ensureAnonymousSession();
        jwt = session.token;
      }

      let cacheHit = false;
      let exactLocalOffers: PriceOffer[] = [];

      try {
        const fastRes = await apiRequest<FastResponse>('/api/search/fast', {
          body: {
            query,
            lat: coords?.lat ?? null,
            lng: coords?.lng ?? null,
            smack_level: tier,
          },
        });

        if (searchIdRef.current !== currentId) return;

        if (fastRes.cache_hit && fastRes.top_3_offers.length > 0) {
          cacheHit = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          setState((prev) => ({
            ...prev,
            beat: 3,
            offers: fastRes.top_3_offers,
            localWildcard: fastRes.substitute_local ?? null,
            sponsoredDeal: fastRes.sponsored_deal ?? null,
            smackText: fastRes.smack_text ?? prev.smackText,
            isLiveSmack: true,
            clapBackOpen: true,
            isLoadingPrices: false,
          }));
          return;
        }

        exactLocalOffers = (fastRes.exact_local ?? []).map((d) => ({
          merchant: `${d.store_name} (Local)`,
          title: d.product_name,
          price: Number(d.sale_price),
          shipping: 0,
          total_price: Number(d.sale_price),
          affiliate_url: '',
          source: 'local',
          image_url: d.photo_url,
        }));

        if (exactLocalOffers.length > 0 || fastRes.substitute_local) {
          setState((prev) => ({
            ...prev,
            offers: exactLocalOffers,
            localWildcard: fastRes.substitute_local ?? null,
          }));
        }
      } catch (err) {
        console.warn('search-fast error:', err);
      }

      if (cacheHit) return;

      await streamSearchLive({
        jwt,
        query,
        tier,
        onPrices: (liveOffers) => {
          if (searchIdRef.current !== currentId) return;
          const merged = [...liveOffers, ...exactLocalOffers]
            .sort((a, b) => a.total_price - b.total_price)
            .slice(0, 3);
          const lowestPrice = merged[0]?.total_price ?? null;

          setState((prev) => ({
            ...prev,
            beat: 2,
            offers: merged,
            isLoadingPrices: false,
          }));

          timeoutRef.current = setTimeout(() => {
            if (searchIdRef.current !== currentId) return;
            setState((prev) => {
              if (prev.isLiveSmack) return prev;
              return {
                ...prev,
                beat: 3,
                smackText: formatTimeoutFallback(tier, lowestPrice),
                isLiveSmack: true,
                clapBackOpen: true,
              };
            });
          }, 2000);
        },
        onRoast: (smackText) => {
          if (searchIdRef.current !== currentId || !smackText) return;
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          setState((prev) => ({
            ...prev,
            beat: 3,
            smackText,
            isLiveSmack: true,
            clapBackOpen: true,
          }));
        },
        onError: (msg) => {
          if (searchIdRef.current !== currentId) return;
          setState((prev) => ({
            ...prev,
            isLoadingPrices: false,
            error: msg,
          }));
        },
      });
    },
    [tier],
  );

  const closeClapBack = useCallback(() => {
    setState((prev) => ({ ...prev, clapBackOpen: false }));
  }, []);

  return { ...state, search, closeClapBack };
}
