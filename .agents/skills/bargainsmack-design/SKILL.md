---
name: bargainsmack-design
description: Custom mobile UI/UX design system and frontend engineering skill for BargainSmack (Expo React Native). Enforces a bold "Street-Smart Clearance & Arcade Banter" aesthetic, zero AI-slop defaults, native Expo Router ergonomics, and strict visual hierarchy for the 3+1+1 price comparison, Smack Slider, and 1-turn Clap Back mechanics.
---

# BargainSmack Mobile UI/UX Design Skill

Use this skill whenever designing, building, or polishing any screen, component, modal, or animation in the **BargainSmack** Expo React Native app.

## 1. Mandatory Two-Pass Design Workflow
Before writing React Native JSX or StyleSheet/NativeWind code for any new screen or major component, complete a brief **Pass 1 Design Plan** in your reasoning:
1. **Visual Hierarchy Check:** Confirm the user can identify in under 2 seconds: (a) the lowest price, (b) the AI's smack-talk bubble, and (c) the primary tap target.
2. **Anti-Slop Audit:** Verify the layout does NOT rely on generic "AI app" defaults (purple-indigo gradients, sterile SaaS gray cards with uniform drop shadows, cramped pill soup, or generic system alerts).
3. **Mobile Thumb-Zone Check:** Ensure primary actions (Search bar, Snap Deal `+` FAB, Smack Slider, and Clap Back input) sit comfortably within one-handed thumb reach.

---

## 2. Aesthetic Direction: "Tactile Clearance & Arcade Banter"
BargainSmack is **not** a sterile fintech budget tracker—it is a high-energy, street-smart deal-hunting sport paired with a sharp-tongued AI sidekick.
- **Visual Metaphor:** Crisp retail price tags, high-contrast clearance stickers, bold tabular numbers, and snappy arcade-style dialogue bubbles.
- **Surface Strategy (High-Contrast Daylight-First):** Shoppers use this app under harsh fluorescent store lighting (Target, Walmart, Home Depot). Default to a crisp, high-legibility light theme with dark ink surfaces for the AI banter theater so text is readable in any aisle.

### Color Tokens (Use Semantic Tokens, Never Random Hexes)
- **Canvas & Cards:**
  - `bg-canvas`: `#F7F6F2` (Warm receipt-paper off-white; reduces fluorescent glare)
  - `bg-surface`: `#FFFFFF` (Pure white for price comparison cards)
  - `bg-banter`: `#141416` (Near-black charcoal theater card for Talking Smack & Clap Backs)
- **Brand & Semantic Accents:**
  - `accent-deal`: `#00C853` (Electric Clearance Green — `#1` lowest price badge, savings deltas, positive confirmation)
  - `accent-wildcard`: `#FF6D00` (Safety Tag Orange — Slot 4 Local GPS Wildcard badge & distance pins)
  - `accent-smack`: `#FF2E54` (Crimson Punch — Ruthless/Unhinged slider states, Clap Back send button, roast highlights)
  - `accent-mild`: `#2979FF` (Cool Cobalt — Mild slider state)
- **Typography & Borders:**
  - `text-primary`: `#111113`
  - `text-secondary`: `#5C5C66`
  - `border-crisp`: `#E2E0D8` (1px–1.5px solid borders; use dashed `1.5px` `#FF6D00` border for Slot 4 Local Wildcard and subtle muted border for Slot 5 Sponsored).

### Typography Rules
- **Display & Headings:** Bold geometric sans-serif (`Space Grotesk` or `Plus Jakarta Sans` Bold/ExtraBold, tight `-0.5` letter-spacing) for app headers, store names, and roast punchlines.
- **Prices & Deltas (Mandatory):** Always apply `fontVariant: ['tabular-nums']` to every price, distance (`1.8 mi`), savings delta (`Save $42`), and countdown timer so numbers align cleanly and never jitter during Beat 1 → Beat 2 reveals.

---

## 3. Signature Component Design Specs

### A. The "3 + 1 + 1" Price Stack (`PriceCard.tsx`)
- **Slots 1–3 (Organic Exact Matches):**
  - Rank #1 gets a high-contrast `#00C853` **"LOWEST PRICE"** corner tag and bold `24px` tabular price.
  - Show delivered total price prominently; display shipping note (`Free Prime`, `+$5.99 ship`, or `📍 1.4 mi • ❤️ 12`) directly underneath.
  - Keep cards scannable: max 3 data points per row (Merchant/Store, Total Price, Action Chevron).
- **Slot 4 (Local Wildcard / Alternative):**
  - Visually separated below Slot 3 with a small gap and header label: `NEARBY SIMILAR DEAL`.
  - Styled with a dashed `#FF6D00` border, thumbnail of the user-uploaded shelf photo, distance pill, and green savings badge (`Save $38 vs #1`).
- **Slot 5 (Sponsored — Phase 3 Only):**
  - Clearly badged `SPONSORED` in muted uppercase micro-type (`11px`). Never mimic Slot #1 styling.

### B. Talking Smack Theater & 1-Turn Clap Back (`SmackBanner.tsx` & `ClapBackDrawer.tsx`)
- Render in a high-contrast `#141416` dark card anchored prominently above or directly integrated with the search results.
- **Beat 1 → Beat 3 Transition:** Show the local Pre-Smack immediately at `0.0s` with a subtle pulsing indicator. When the live roast arrives, crossfade smoothly (`200ms`) and fire `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)`.
- **1-Turn Clap Back Input:**
  - Display a pill badge: `1 CLAP BACK LEFT` (or `3 LEFT` for Smack Pass).
  - Include a live character counter (`0/140`) that turns `#FF2E54` above `120` chars.
  - After the AI's <15-word mic-drop closer renders, show a sleek `2.5s` shrinking progress bar along the bottom edge of the drawer before auto-collapsing into a compact, tappable **"View / Share Roast"** banner.

### C. The Smack Slider (`SmackSlider.tsx`)
- 4 distinct detents (`Mild` → `Spicy` → `Ruthless` → `Unhinged`) with haptic ticks (`Haptics.selectionAsync()`) on every step change.
- Color-shift the active track and thumb icon dynamically across the 4 levels (Cobalt Smirk → Orange Pepper → Crimson Fire → Skull/Explosion).

### D. Native Mobile Ergonomics & Guardrails
- **Touch Targets:** Minimum `44x44pt` (`48dp` Android) hit area on all interactive pills, Like buttons, Report/Block `...` menus, and store selector chips.
- **Safe Areas & Keyboard:** Always wrap screens in `SafeAreaView` (`react-native-safe-area-context`) and use `KeyboardAvoidingView` so the Clap Back input bar sits cleanly above the iOS/Android keyboard.
- **External Links Only:** Outbound retailer and Amazon links must open via `Linking.openURL()` in the system browser/app—never an embedded WebView.
- **Reduced Motion:** Respect `AccessibilityInfo.isReduceMotionEnabled()` by disabling bounce springs and progress-bar animations when enabled.

---

## 4. Built-In Self-Critique Checklist (Before Finishing Any UI Task)
Before concluding a UI task, verify:
1. Are all prices using `tabular-nums`?
2. Does Beat 2 render prices immediately without waiting on the AI roast?
3. Is the `...` menu (Report Photo / Block User) accessible on every local GPS deal card?
4. Is the Amazon Associates disclosure visible in the search footer and Info screen?