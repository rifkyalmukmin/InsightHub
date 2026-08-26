import { getRedisClient } from '@/lib/cache/redis';
import { logger } from '@/lib/logger';

export async function redisRateLimit(
  identifier: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number } | null> {
  const client = getRedisClient();
  if (!client) return null;

  try {
    if (client.status !== 'ready') {
      await client.connect();
    }

    const key = `ratelimit:${identifier}`;
    const count = await client.incr(key);

    if (count === 1) {
      await client.pexpire(key, windowMs);
    }

    const ttl = await client.pttl(key);
    const resetAt = Math.floor((Date.now() + (ttl > 0 ? ttl : windowMs)) / 1000);

    if (count > maxRequests) {
      return { allowed: false, remaining: 0, resetAt };
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - count),
      resetAt,
    };
  } catch (error) {
    logger.warn({ err: error }, 'Redis rate limit failed, falling back to DB');
    return null;
  }
}
