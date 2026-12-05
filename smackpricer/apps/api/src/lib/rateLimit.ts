import { redis } from './redis.js';

export const MAX_CLAPBACK_CHARS = 140;

export const RATE_LIMITS = {
  search: 25,
  clapback: 25,
  upload: 10,
} as const;

export function enforceClapBackReply(input: unknown): string {
  if (typeof input !== 'string') {
    throw new Error('user_reply must be a string');
  }
  if (input.trim().length === 0 || input.length > MAX_CLAPBACK_CHARS) {
    throw new Error(`user_reply must be 1-${MAX_CLAPBACK_CHARS} characters`);
  }
  return input.trim();
}

/** Redis-backed per-user hourly rate limiter (25 searches/hr, 25 clapbacks/hr, 10 uploads/hr). */
export async function checkRateLimit(
  userId: string,
  action: keyof typeof RATE_LIMITS,
): Promise<{ allowed: boolean; remaining: number }> {
  const maxPerHour = RATE_LIMITS[action];
  const key = `rl:${action}:${userId}`;

  try {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, 3600);
    }
    if (count > maxPerHour) {
      return { allowed: false, remaining: 0 };
    }
    return { allowed: true, remaining: maxPerHour - count };
  } catch {
    // Fail open if Redis is temporarily unreachable
    return { allowed: true, remaining: maxPerHour };
  }
}
