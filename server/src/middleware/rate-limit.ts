import { Request, Response, NextFunction } from 'express';
import { getRedisClient } from '../config/redis.js';
import { AppError } from './error-handler.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('RateLimit');

export interface RateLimitOptions {
  /** Length of the sliding window, in seconds. */
  windowSeconds: number;
  /** Maximum requests permitted per key within the window. */
  max: number;
  /** Namespace so different limiters never collide in Redis. */
  keyPrefix: string;
  /**
   * Builds the identity being limited. Defaults to the caller's IP.
   * Return a stable string — it becomes part of the Redis key.
   */
  identify?: (req: Request) => string;
}

/**
 * Redis-backed fixed-window rate limiter.
 *
 * Uses INCR + EXPIRE rather than a token bucket: the first request in a window
 * sets the TTL, and every request in that window increments the same counter.
 * Cheap (two round trips, pipelined) and good enough to stop a scripted abuser
 * from draining the LLM budget.
 *
 * Fails OPEN. If Redis is unreachable we log and allow the request through —
 * a cache outage must not take the chat widget down for every customer. The
 * hard cost ceiling is the per-account monthly quota, not this limiter.
 */
export function rateLimit(options: RateLimitOptions) {
  const { windowSeconds, max, keyPrefix, identify } = options;

  return async function rateLimitMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const identity = identify ? identify(req) : req.ip || 'unknown';
      const key = `ratelimit:${keyPrefix}:${identity}`;

      const redis = getRedisClient();

      // Pipeline so the counter and its TTL are set in a single round trip.
      // EXPIRE with the NX flag only sets a TTL when none exists, which keeps
      // the window anchored to the first request instead of sliding forward
      // on every hit (that would let a steady stream of traffic never reset).
      const [incrResult] = (await redis
        .multi()
        .incr(key)
        .expire(key, windowSeconds, 'NX')
        .exec()) as [[Error | null, number], [Error | null, number]];

      const count = incrResult[1];

      const remaining = Math.max(0, max - count);
      res.setHeader('RateLimit-Limit', max);
      res.setHeader('RateLimit-Remaining', remaining);

      if (count > max) {
        const ttl = await redis.ttl(key);
        if (ttl > 0) {
          res.setHeader('Retry-After', ttl);
        }
        throw new AppError('Too many requests. Please slow down.', 429);
      }

      next();
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
        return;
      }
      // Redis unavailable — fail open rather than break every widget.
      logger.error(
        `Rate limit check failed, allowing request: ${(error as Error).message}`
      );
      next();
    }
  };
}
