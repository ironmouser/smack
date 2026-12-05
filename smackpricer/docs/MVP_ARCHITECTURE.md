# SmackPricer — MVP Technical Architecture & Prompts

## 1. Recommended MVP Stack (Railway Pro + AWS S3)
- **Client:** React Native (Expo) + TypeScript (`expo-camera`, `expo-location` `"When In Use"`, `expo-haptics`, `expo-notifications`, `react-native-purchases` / RevenueCat for Phase 2 Smack Pass `$1.99/mo` & `$12.99` Lifetime IAP).
- **Backend API (`apps/api`):** Node.js + TypeScript (Hono) deployed on **Railway**, issuing and verifying signed JWTs (anonymous device auth, Google Cloud OAuth, Apple Sign-In).
- **Database:** **Railway PostgreSQL** with `postgis` and `pg_trgm` extensions enabled, using a standalone `users` table.
- **Cache & Rate Limiting:** **Railway Redis** (`ioredis`) for the 6-hour `price_cache` (storing `top_3_offers` + all 4 `smack_variants` with native Redis TTL `21600s`) and hourly per-user rate limits (25 searches/hr, 25 Clap Backs/hr, 10 uploads/hr).
- **Photo Storage:** **AWS S3** (`@aws-sdk/client-s3`) for storing verified local shelf deal photos.
- **AI Engine:** Gemini 2.5 Flash (multimodal shelf photo extraction & safety gate) and Gemini 2.5 Flash-Lite (low-latency Talking Smack & Clap Back generation with thinking disabled for speed).
- **Price Data Aggregation:**
  - Real-time synchronous Google Shopping SERP API (Serper `https://google.serper.dev/shopping`) for `<1.2s` response times.
  - Amazon Associates search link bridge (Phase 1A) -> Amazon Creators API `searchItems` (Phase 1B once 10 qualifying sales/30 days are met).

---

## 2. Database Schema (Railway PostgreSQL + PostGIS + `pg_trgm`)

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Standalone Users (Anonymous Device JWT, Google Cloud OAuth, Apple Sign-In)
CREATE TABLE users (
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

-- Blocked Users (Apple Guideline 1.2 UGC Requirement)
CREATE TABLE user_blocks (
  blocker_id UUID REFERENCES users(id) ON DELETE CASCADE,
  blocked_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id)
);

-- Crowd-Sourced Local GPS Sale Deals
CREATE TABLE local_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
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

CREATE INDEX local_deals_geo_idx ON local_deals USING gist (location);
CREATE INDEX local_deals_name_trgm_idx ON local_deals USING gin (product_name gin_trgm_ops);

-- Likes & Auto-Increment Trigger
CREATE TABLE deal_likes (
  deal_id UUID REFERENCES local_deals(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (deal_id, user_id)
);

-- Reports & Auto-Hide (>= 2) Trigger
CREATE TABLE deal_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID REFERENCES local_deals(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (deal_id, reporter_id)
);

-- Phase 3: Sponsored Placements (Slot #5)
CREATE TABLE sponsored_deals (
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
```

---

## 3. Redis Key Design (Railway Redis)
- `price_cache:{normalized_query}` (TTL `21600s` / 6 hours): JSON `{ top_3_offers, smack_variants, fetched_at }`.
- `rl:{action}:{user_id}` (TTL `3600s` / 1 hour): integer counter for `search` (`25/hr`), `clapback` (`25/hr`), and `upload` (`10/hr`).
