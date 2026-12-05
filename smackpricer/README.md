# SmackPricer

Price comparison with attitude: progressive 3-beat search, local shelf-tag deals, and 4-tier AI roasts.

## Project Structure
- `apps/mobile/` — Expo React Native + TypeScript client (Expo Router)
- `apps/api/` — Node.js + TypeScript (Hono) backend deployed on Railway Pro (PostgreSQL + PostGIS/`pg_trgm`, Redis, AWS S3)
- `docs/MVP_ARCHITECTURE.md` — Schema, Redis keys, 3-beat pipelines, and JSON prompts

## Local Setup
1. Copy `.env.example` to `.env` and fill in your Railway Postgres, Redis, AWS S3, and API keys.
2. Run SQL migrations in `apps/api/migrations/` against your Railway PostgreSQL instance:
   ```bash
   psql "$DATABASE_URL" -f apps/api/migrations/001_init_schema.sql
   psql "$DATABASE_URL" -f apps/api/migrations/002_triggers_and_functions.sql
   psql "$DATABASE_URL" -f apps/api/migrations/003_sponsored_deals.sql
   ```
3. Start the API server (`apps/api`):
   ```bash
   cd apps/api && npm install && npm run dev
   ```
4. Run the Expo mobile client (`apps/mobile`):
   ```bash
   cd apps/mobile && npm install && npx expo start
   ```
