-- 003_sponsored_deals.sql: Phase 3 Slot #5 geo-targeted sponsored table

CREATE TABLE IF NOT EXISTS public.sponsored_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_name TEXT NOT NULL,
  product_title TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  destination_url TEXT NOT NULL,
  category_keywords TEXT[] NOT NULL,
  target_location GEOGRAPHY(Point, 4326),
  radius_meters INT DEFAULT 24140,
  cpc_bid NUMERIC(6, 2) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS sponsored_deals_geo_idx ON public.sponsored_deals USING gist (target_location);
