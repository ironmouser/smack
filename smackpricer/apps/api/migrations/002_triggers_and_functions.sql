-- 002_triggers_and_functions.sql: Likes/reports auto-triggers, auto-hide >= 2, PostGIS search RPC

-- 1. Like increment trigger
CREATE OR REPLACE FUNCTION public.handle_deal_like() RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.local_deals
  SET likes_count = likes_count + 1
  WHERE id = NEW.deal_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_deal_like ON public.deal_likes;
CREATE TRIGGER on_deal_like
  AFTER INSERT ON public.deal_likes
  FOR EACH ROW EXECUTE FUNCTION public.handle_deal_like();

-- 2. Report increment + auto-hide (>= 2) trigger
CREATE OR REPLACE FUNCTION public.handle_deal_report() RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.local_deals
  SET reports_count = reports_count + 1,
      status = CASE WHEN reports_count + 1 >= 2 THEN 'hidden' ELSE status END
  WHERE id = NEW.deal_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_deal_report ON public.deal_reports;
CREATE TRIGGER on_deal_report
  AFTER INSERT ON public.deal_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_deal_report();

-- 3. PostGIS + pg_trgm Search Function (10-15 mile radius = 24140m)
CREATE OR REPLACE FUNCTION public.search_local_deals(
  p_query TEXT,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_meters INT DEFAULT 24140,
  p_viewer_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  product_name TEXT,
  brand TEXT,
  model_sku TEXT,
  category TEXT,
  sale_price NUMERIC(10, 2),
  store_name TEXT,
  photo_url TEXT,
  initial_smack TEXT,
  likes_count INT,
  distance_meters DOUBLE PRECISION,
  similarity_score REAL,
  created_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    d.id,
    d.user_id,
    d.product_name,
    d.brand,
    d.model_sku,
    d.category,
    d.sale_price,
    d.store_name,
    d.photo_url,
    d.initial_smack,
    d.likes_count,
    ST_Distance(d.location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography) AS distance_meters,
    similarity(d.product_name, p_query) AS similarity_score,
    d.created_at,
    d.expires_at
  FROM public.local_deals d
  WHERE d.status = 'active'
    AND d.expires_at > NOW()
    AND ST_DWithin(d.location, ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography, p_radius_meters)
    AND (
      d.product_name % p_query
      OR d.product_name ILIKE '%' || p_query || '%'
      OR (d.model_sku IS NOT NULL AND d.model_sku ILIKE '%' || p_query || '%')
    )
    AND (
      p_viewer_id IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM public.user_blocks ub
        WHERE ub.blocker_id = p_viewer_id AND ub.blocked_id = d.user_id
      )
    )
  ORDER BY similarity(d.product_name, p_query) DESC, distance_meters ASC
  LIMIT 10;
END;
$$ LANGUAGE plpgsql STABLE;
