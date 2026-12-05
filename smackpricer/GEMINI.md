# SmackPricer — Product & Agent Context

## Core Concept & Target Audience
**SmackPricer** is a mobile-first price-comparison app (React Native / Expo + TypeScript) that blends live online price hunting with crowd-sourced local GPS store deals—wrapped in a trash-talking AI persona.
- **Primary Audience (Volume Engine — 85%):** Ages 18–34, mobile-first suburban/urban deal hunters (\$40k–\$85k income) who scan items in-store (Target, Walmart, Home Depot), hunt clearance racks, and share funny screenshots in group chats. Subscription-allergic; monetized via affiliate clicks and one-time unlocks.
- **Secondary Audience (Payer Segment — 15%):** Ages 22–40, gamified banter & humor-utility fans (CARROT Weather / Duolingo style) who treat the Smack Slider, Clap Backs, and local deal likes as a competitive game.

## Signature Brand Vocabulary (Use Consistently in UI & Prompts)
- **Talking Smack:** The AI persona's humorous, judgmental commentary on user searches, price gaps, and uploaded deals.
- **Smack Slider:** A 4-tier user-controlled intensity setting for the AI persona:
  1. `Mild` (Playful nudge / sarcastic best friend)
  2. `Spicy` (Default — judgmental bargain hunter questioning brand loyalty & impulse buys)
  3. `Ruthless` (No mercy on vanity purchases & retail markups, strictly PG-13)
  4. `Unhinged` (Theatrical outrage at spending habits)
- **Clap Back:** A strict **1-turn reply mechanic** (free tier). After the AI talks smack, the user gets **one reply** ("1 Clap Back Remaining", max 140 chars). The AI fires back a short closer (<15 words, no follow-up questions), holds for ~2.5–3 seconds, and auto-collapses the dialog back to a shareable banner.

## Core Product Mechanics

### 1. The "3 + 1 + 1" Price Comparison Layout
- **Slots 1–3 (Sacred Organic Top 3):** Strictly apples-to-apples exact SKU/model matches sorted by lowest total delivered price. Combines live online retailers + verified exact-match local GPS photo deals within a 10–15 mile radius. Never corrupt Slots 1–3 with paid placements.
- **Slot 4 (Local Wildcard / Alternative):** Visually separated card below the Top 3. Surfaces a *similar* (non-exact substitute) local GPS sale item nearby if cheaper than the #1 exact price (displays photo, distance, price delta, and like count).
- **Slot 5 (Sponsored Placement — Phase 3 Only):** Dedicated, clearly labeled "Sponsored" card below Slot 4 for local brick-and-mortar stores or DTC brands—accompanied by self-aware AI smack talk about the sponsorship.

### 2. Progressive 3-Beat Search UX (Never Block Prices on AI)
When a user submits a search or barcode scan, execute a non-blocking, 3-beat progressive reveal:
- **Beat 1 (0.0s – 0.3s | Instant Launch):**
  - Client immediately renders **3+1 skeleton cards** and displays a zero-latency local **"Pre-Smack" placeholder** matched to `user.smack_level` (e.g., *Spicy*: *"Hold on, let me see how badly you're about to get ripped off..."*).
  - Client fires two parallel requests: `POST /api/search/fast` (PostGIS local GPS deals + Redis `price_cache` lookup) and `POST /api/search/live` (cache-miss SERP/Amazon fetch + Gemini smack generation).
  - If `price_cache` hits in Redis, all 3+1 cards and the cached roast render in **<0.4s** with no Beat 2/3 wait.
- **Beat 2 (~0.8s – 1.5s | Prices Lock In First):**
  - As soon as online SERP/Amazon prices return, flip the skeletons into the **Top 3 Exact Matches** and **Slot 4 Local Wildcard** immediately—**do not wait for Gemini to finish**.
- **Beat 3 (~1.5s – 2.5s | Real Roast & Clap Back Reveal):**
  - Once Gemini Flash-Lite returns the item-specific roast, smoothly crossfade the Pre-Smack placeholder into the real **Talking Smack** bubble with a light haptic tap (`Expo.Haptics.ImpactFeedbackStyle.Light`) and slide open the **"1 Clap Back Remaining"** input bar.
  - **Timeout Safety Valve:** If the LLM call exceeds **2.0 seconds** after prices land, swap in a variable-injected fallback roast (`"Found it for {lowest_price}—try not to blow the savings on something equally dumb"`) and open the Clap Back bar so the UI never stalls.

### 3. Local GPS Sale Uploads & AI Vision Pipeline
- Users snap a single live photo of an in-store item + price tag and confirm the store via a **100m nearby-places pill selector** (Apple MapKit / Google Places).
- **Single-Call Multimodal Vision Processing:**
  - **Safety & Relevance Gate:** Rejects NSFW/PII/faces (`contains_pii_or_faces = false`) and non-retail photos (`is_retail_product = true`, `has_visible_price = true`). Non-retail/joke photos get roasted locally on the user's screen without publishing to the public GPS pool.
  - **Extraction:** Extracts `product_name`, `brand`, `model_sku`, `category`, and numeric `sale_price`. (Exact vs. substitute classification happens at **search time**, not upload time.)
  - **Freshness & Trust:** Local deals auto-expire after 72 hours; "Likes" act as crowd-verification badges.

### 4. Hybrid AI vs. Template Strategy (Zero-Waste Caching)
- **Cached Opening Smacks:** Cache all 4 Smack Slider opening roasts (`Mild`, `Spicy`, `Ruthless`, `Unhinged`) inside Railway Redis `price_cache` (6-hour native TTL) alongside Top 3 offers so popular repeat searches cost \$0 in both SERP and LLM tokens.
- **Live On-the-Fly LLM Generation:** Cache misses, searches where a unique local GPS deal enters Slots 1–4, 1-turn Clap Back closers (<15 words), and photo-upload roasts.
- **Pre-Created Templates (\$0 token cost):** "Someone liked your sale" push notifications (variable-injected pools per Smack Slider tier), Smack Slider adjustment toasts, Beat 1 Pre-Smack placeholders, and >2.0s timeout fallbacks.

### 5. Onboarding, Permissions & Apple Guideline 1.2 UGC Compliance
- **Interactive Onboarding:** 4-step interactive walkthrough where users test the **Smack Slider** and fire a sample **Clap Back** live before reaching the main screen.
- **EULA Acceptance Gate:** Require explicit acceptance of UGC Terms of Use (`accepted_ugc_terms = true`) before uploading or viewing public local GPS deals.
- **GPS Pre-Prompt:** Request `"When In Use"` location only when uploading/searching nearby deals. Preceded by an in-character pre-prompt (*"Don't overthink it—just share the location already"*). Denying ("Maybe Later") triggers a playful roast (*"You chickened out on sharing the sale location. lol"*) and saves the find privately.
- **Moderation:** Include "Report Photo" and "Block User" on every local deal card; auto-hide at `reports_count >= 2` and fire an admin webhook at `reports_count >= 1` for <24hr SLA review.

## Phased Monetization & Amazon Integration Architecture
- **Phase 1A (Day-1 Launch):**
  - Outbound affiliate link wrapping via Google Shopping SERP API + Sovrn Commerce / Skimlinks fallback on Slots 1–3.
  - **Amazon Bridge (0 to 10 Qualifying Sales):** Render a compliant `Check Price on Amazon →` button linking directly to `https://www.amazon.com/s?k={query}&tag={YOUR_ASSOCIATE_TAG}` opened in the external browser (never WebView, never link-shortened) + mandatory Associates disclosure in the Info screen and search footer.
- **Phase 1B (Post-10 Amazon Sales / 30 Days):**
  - Upgrade to the official **Amazon Creators API** (OAuth 2.0 LwA token cached server-side) to pull live Amazon offers into Slots 1–3, with an automatic circuit breaker back to the Phase 1A search button if sales ever dip below 10 orders in 30 days.
- **Phase 2 (Traction — Consumer Monetization):**
  - **Smack Pass** offered as **\$1.99/month subscription** OR **\$12.99 one-time Lifetime Unlock** (charm + anchor pricing).
  - Unlocks: **3-turn Clap Back rounds** (up from 1), **Specialty Smack Personas** (e.g., *Gordon Ramsay-style Chef*, *Disappointed Parent*, *Wall Street Bro*), and **Profile/Leaderboard Flair** on local GPS deals. *(Do NOT mention sponsored ad removal on the paywall until Phase 3 ships).*
- **Phase 3 (Scale — B2B Sponsored Placement):**
  - Launch **Slot #5 ("Sponsored")** for hyper-local brick-and-mortar businesses and DTC brands (CPC or monthly zip-code placements).
  - Grandfather all existing and new **Smack Pass** holders so Slot #5 is hidden by default for them (with a Settings toggle to view sponsor roasts) and add *"Ad-Free / Hide Sponsored Deals"* to the paywall perks list.

## Safety & App Store Guardrails
- Keep all "Talking Smack" content strictly aimed at **products, prices, stores, and general shopping habits**—never personal identity, body image, or self-harm/financial distress—to ensure Apple App Store and Google Play compliance.