import { Request, Response, NextFunction } from 'express';
import { Bot } from '../modules/bots/bot.model.js';
import { UsageService } from '../modules/usage/usage.service.js';
import { AppError } from './error-handler.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('EnforceQuota');
const usageService = new UsageService();

/**
 * Blocks a bot's public chat endpoint once its OWNER has spent their monthly
 * message allowance.
 *
 * The caller here is an anonymous site visitor with no account of their own,
 * so the quota cannot come from the request — it is resolved botId -> bot.userId
 * -> that account's plan and month-to-date usage.
 *
 * This is the layer that actually caps cost. The rate limiter slows a single
 * abusive client down; only the quota puts a ceiling on the monthly bill.
 *
 * Fails CLOSED on an over-quota account (402) but OPEN on an internal error:
 * a Mongo hiccup should not take every customer's widget offline. The
 * consequence of the open failure is bounded by the rate limiter.
 */
export async function enforceQuota(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const botId = req.params.botId as string;

    const bot = await Bot.findById(botId).select('userId');
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

    const hasQuota = await usageService.hasQuotaRemaining(bot.userId);
    if (!hasQuota) {
      // 402 Payment Required. The widget renders this as a neutral
      // "temporarily unavailable" message — a visitor on a customer's website
      // must never see anything resembling a billing notice.
      throw new AppError(
        'This chatbot has reached its monthly message limit.',
        402
      );
    }

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    logger.error(
      `Quota check failed, allowing request: ${(error as Error).message}`
    );
    next();
  }
}
