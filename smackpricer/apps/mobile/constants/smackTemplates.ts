export type SmackTier = 'Mild' | 'Spicy' | 'Ruthless' | 'Unhinged';

export const SMACK_TIERS: SmackTier[] = ['Mild', 'Spicy', 'Ruthless', 'Unhinged'];

/** Zero-latency Beat 1 "Pre-Smack" Thinking Placeholders (0.0s) keyed by SmackTier. */
export const PRE_SMACK_TEMPLATES: Record<SmackTier, string[]> = {
  Mild: ["Checking the internet so you don't overpay..."],
  Spicy: ["Hold on, let me see how badly you're about to get ripped off..."],
  Ruthless: ["Searching for a discount on something you definitely don't need..."],
  Unhinged: ["Brace yourself, I'm calculating how much money you're about to light on fire..."],
};

/** >2.0s LLM Timeout Fallback. */
export const TIMEOUT_FALLBACK_SMACK =
  'Found it for {lowest_price}—try not to blow the savings on something equally dumb.';

export function pickPreSmack(tier: SmackTier): string {
  const pool = PRE_SMACK_TEMPLATES[tier] ?? PRE_SMACK_TEMPLATES.Spicy;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function formatTimeoutFallback(_tier: SmackTier, lowestPrice?: number | null): string {
  const formatted = lowestPrice != null ? `$${lowestPrice.toFixed(2)}` : 'the best price';
  return TIMEOUT_FALLBACK_SMACK.replace('{lowest_price}', formatted);
}
