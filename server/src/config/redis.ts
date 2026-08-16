import Redis from 'ioredis';
import { env } from './env.js';

let redis: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redis) {
    redis = new Redis(env.REDIS_URL, {
      /**
       * Fail fast when Redis is unavailable.
       *
       * Every consumer of this client (rate limiter, usage counters, response
       * cache) is written to degrade gracefully — but "degrade gracefully"
       * only helps if the failure is FAST. With ioredis defaults, a command
       * issued while Redis is down waits for the offline queue plus three
       * retries with backoff: measured at ~8 seconds per request. Every
       * rate-limited endpoint would take 8s to serve, which is an outage in
       * everything but name.
       *
       * enableOfflineQueue: false makes commands reject immediately while
       * disconnected, so the fallback path runs in milliseconds.
       */
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      retryStrategy(times) {
        // Keep reconnecting in the background so the app recovers on its own
        // once Redis comes back, without blocking any request in the meantime.
        return Math.min(times * 200, 2000);
      },
    });

    redis.on('connect', () => {
      console.log('✅ Redis connected');
    });

    redis.on('error', (err) => {
      console.error('Redis error:', err.message);
    });
  }

  return redis;
}

export async function disconnectRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    redis = null;
  }
}
