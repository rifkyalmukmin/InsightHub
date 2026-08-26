import Redis from 'ioredis';
import { logger } from '@/lib/logger';

let redis: Redis | null = null;

/**
 * Returns a shared Redis client, or null when REDIS_URL is not configured.
 * Callers must handle the null case (skip caching, hit DB directly).
 */
export function getRedisClient(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;

  if (!redis) {
    redis = new Redis(url, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      enableReadyCheck: false,
    });
    redis.on('error', (err) =>
      logger.warn({ err: err.message }, 'Redis cache connection error')
    );
  }
  return redis;
}

async function ensureConnected(client: Redis): Promise<boolean> {
  if (client.status === 'ready') return true;
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  }
}

/**
 * Get a cached value. Returns null on miss or when Redis is unavailable.
 */
export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;

  try {
    if (!(await ensureConnected(client))) return null;
    const raw = await client.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (error) {
    logger.warn({ err: error, key }, 'Cache get failed');
    return null;
  }
}

/**
 * Set a cached value with a TTL in seconds.
 */
export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  try {
    if (!(await ensureConnected(client))) return;
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (error) {
    logger.warn({ err: error, key }, 'Cache set failed');
  }
}

/**
 * Delete one or more cache keys (pattern-based invalidation).
 * Accepts exact keys or a glob pattern (e.g. "dashboard:user123:*").
 */
export async function cacheInvalidate(...patterns: string[]): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  try {
    if (!(await ensureConnected(client))) return;

    for (const pattern of patterns) {
      if (pattern.includes('*')) {
        const keys = await client.keys(pattern);
        if (keys.length > 0) {
          await client.del(...keys);
        }
      } else {
        await client.del(pattern);
      }
    }
  } catch (error) {
    logger.warn({ err: error, patterns }, 'Cache invalidate failed');
  }
}
