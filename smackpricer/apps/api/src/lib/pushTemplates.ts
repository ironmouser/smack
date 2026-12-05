/** Tiered "Someone Liked Your Sale" zero-token push notification pool. */

import type { SmackLevel } from './gemini.js';

export const LIKE_PUSH_POOLS: Record<SmackLevel, string[]> = {
  Mild: [
    "Nice work—someone liked your {item_name} find at {store_name} ({like_count} total). You're basically a local hero.",
  ],
  Spicy: [
    "Congrats, one whole stranger validated your {item_name} trip to {store_name}. Don't spend those {like_count} likes all in one place.",
  ],
  Ruthless: [
    'Someone actually liked your {item_name} post from {store_name}. Two people with questionable taste have now found each other.',
  ],
  Unhinged: [
    'ALERT: {like_count} people have now co-signed your {item_name} madness at {store_name}. Someone revoke your phone privileges.',
  ],
};

export function formatLikePushMessage(
  smackLevel: SmackLevel,
  itemName: string,
  storeName: string,
  likeCount = 1,
): string {
  const pool = LIKE_PUSH_POOLS[smackLevel] ?? LIKE_PUSH_POOLS.Spicy;
  const template = pool[Math.floor(Math.random() * pool.length)];
  return template
    .replaceAll('{item_name}', itemName)
    .replaceAll('{store_name}', storeName)
    .replaceAll('{like_count}', String(likeCount));
}

export async function sendExpoPush(pushToken: string, title: string, body: string) {
  if (!pushToken || !pushToken.startsWith('ExponentPushToken')) return;

  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: pushToken, sound: 'default', title, body }),
  }).catch((err) => console.warn('Expo push failed:', err));
}
