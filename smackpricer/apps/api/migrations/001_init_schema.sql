-- 001_init_schema.sql: Railway PostgreSQL (postgis, pg_trgm, pgcrypto, standalone users, local_deals)

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Standalone Users (Anonymous Device JWT, Google Cloud OAuth, Apple Sign-In)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  device_id TEXT UNIQUE,
  auth_provider TEXT NOT NULL DEFAULT 'anonymous' CHECK (auth_provider IN ('anonymous', 'google', 'apple')),
  provider_user_id TEXT,
  email TEXT,
  smack_level TEXT NOT NULL DEFAULT 'Spicy' CHECK (smack_level IN ('Mild', 'Spicy', 'Ruthless', 'Unhinged')),
  smack_persona TEXT NOT NULL DEFAULT 'Default',
  accepted_ugc_terms BOOLEAN NOT NULL DEFAULT FALSE,
  is_smack_pass BOOLEAN NOT NULL DEFAULT FALSE,
  smack_pass_type TEXT CHECK (smack_pass_type IN ('monthly', 'lifetime')),
  hide_sponsored BOOLEAN NOT NULL DEFAULT FALSE,
  push_token TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS users_provider_uid_idx
  ON public.users (auth_provider, provider_user_id)
  WHERE provider_user_id IS NOT NULL;

-- Blocked Users (Apple Guideline 1.2 UGC Requirement)
CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id)
);

-- Crowd-Sourced Local GPS Sale Deals
CREATE TABLE IF NOT EXISTS public.local_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  brand TEXT,
  model_sku TEXT,
  category TEXT NOT NULL,
  sale_price NUMERIC(10, 2) NOT NULL,
  store_name TEXT NOT NULL,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  photo_url TEXT NOT NULL,
  initial_smack TEXT NOT NULL,
  likes_count INT NOT NULL DEFAULT 0,
  reports_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'hidden', 'private')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '72 hours')
);

CREATE INDEX IF NOT EXISTS local_deals_geo_idx ON public.local_deals USING gist (location);
CREATE INDEX IF NOT EXISTS local_deals_name_trgm_idx ON public.local_deals USING gin (product_name gin_trgm_ops);

-- Likes
CREATE TABLE IF NOT EXISTS public.deal_likes (
  deal_id UUID REFERENCES public.local_deals(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (deal_id, user_id)
);

-- Reports
CREATE TABLE IF NOT EXISTS public.deal_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID REFERENCES public.local_deals(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (deal_id, reporter_id)
);
