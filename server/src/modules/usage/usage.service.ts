import mongoose from 'mongoose';
import { Usage } from './usage.model.js';
import { User } from '../../models/user.model.js';
import { getRedisClient } from '../../config/redis.js';
import { getPlan, type PlanLimits } from '../../config/plans.js';
import { createLogger } from '../../utils/logger.js';

const logger = createLogger('UsageService');

/** Current calendar month as 'YYYY-MM' (UTC, so the reset point is unambiguous). */
export function currentPeriod(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/** Seconds until ~35 days from now — comfortably past any month boundary. */
const PERIOD_TTL_SECONDS = 35 * 24 * 60 * 60;

export interface UsageSnapshot {
  period: string;
  messageCount: number;
  plan: PlanLimits;
  limit: number;
  remaining: number;
  exceeded: boolean;
}

/**
 * Monthly message metering.
 *
 * Redis is the hot path: reading a counter on every visitor message must not
 * cost a database round trip. Mongo is the durable record — the Redis key is
 * seeded from it on a miss, so a cache flush costs a single query rather than
 * every customer's usage history.
 *
 * Counting happens AFTER a message is generated, not before. A visitor whose
 * request fails should not be billed for it, and the pre-request gate reads
 * the already-recorded count.
 */
export class UsageService {
  private key(userId: string, period: string): string {
    return `usage:${userId}:${period}`;
  }

  /**
   * Records one generated assistant message against the bot owner's account.
   *
   * Increments Redis immediately (authoritative for gating within the month)
   * and mirrors to Mongo. A failure here must never break the visitor's chat:
   * the reply has already been produced, and losing one increment is cheaper
   * than returning an error for a message that succeeded.
   */
  async recordMessage(userId: string): Promise<void> {
    const period = currentPeriod();

    try {
      const redis = getRedisClient();
      const key = this.key(userId, period);

      // Seed from Mongo when the key is absent, so a Redis flush mid-month
      // does not silently reset the customer's usage back to zero.
      const exists = await redis.exists(key);
      if (!exists) {
        const record = await Usage.findOne({ userId, period });
        if (record && record.messageCount > 0) {
          await redis.set(key, record.messageCount, 'EX', PERIOD_TTL_SECONDS);
        }
      }

      await redis
        .multi()
        .incr(key)
        .expire(key, PERIOD_TTL_SECONDS, 'NX')
        .exec();
    } catch (error) {
      logger.error(
        `Redis usage increment failed for ${userId}: ${(error as Error).message}`
      );
    }

    try {
      await Usage.findOneAndUpdate(
        { userId, period },
        { $inc: { messageCount: 1 } },
        { upsert: true, new: true }
      );
    } catch (error) {
      logger.error(
        `Durable usage write failed for ${userId}: ${(error as Error).message}`
      );
    }
  }

  /** Month-to-date generated message count for an account. */
  async getMessageCount(userId: string, period = currentPeriod()): Promise<number> {
    try {
      const redis = getRedisClient();
      const cached = await redis.get(this.key(userId, period));
      if (cached !== null) {
        return parseInt(cached, 10) || 0;
      }
    } catch (error) {
      logger.warn(
        `Redis usage read failed, falling back to Mongo: ${(error as Error).message}`
      );
    }

    const record = await Usage.findOne({ userId, period });
    return record?.messageCount ?? 0;
  }

  /** Usage plus the plan limits it is measured against — powers the dashboard meter. */
  async getSnapshot(userId: string): Promise<UsageSnapshot> {
    const period = currentPeriod();
    const [messageCount, user] = await Promise.all([
      this.getMessageCount(userId, period),
      User.findById(userId).select('plan'),
    ]);

    const plan = getPlan(user?.plan);
    const limit = plan.maxMessagesPerMonth;

    return {
      period,
      messageCount,
      plan,
      limit,
      remaining: Math.max(0, limit - messageCount),
      exceeded: messageCount >= limit,
    };
  }

  /**
   * Whether an account has room for one more generated message.
   * Used by the pre-request gate on the public chat endpoint.
   */
  async hasQuotaRemaining(userId: mongoose.Types.ObjectId | string): Promise<boolean> {
    const id = userId.toString();
    const user = await User.findById(id).select('plan');
    const plan = getPlan(user?.plan);
    const count = await this.getMessageCount(id);
    return count < plan.maxMessagesPerMonth;
  }
}
