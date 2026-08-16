import { Request, Response, NextFunction } from 'express';
import { Bot } from '../modules/bots/bot.model.js';
import { AppError } from './error-handler.js';

/**
 * Extracts the hostname from an Origin or Referer header.
 * Returns null when the header is absent or unparseable.
 */
function hostnameFromHeader(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Enforces a bot's `allowedDomains` list on the public chat endpoint.
 *
 * CORS cannot do this job: the widget is designed to be embedded on arbitrary
 * customer domains, so the API must accept any origin at the CORS layer and
 * then gate per-bot here instead.
 *
 * An empty `allowedDomains` array means "any origin" — a new bot has to work
 * in the dashboard preview before its owner has configured anything.
 *
 * Note this is deliberately not a security boundary against a determined
 * attacker: Origin and Referer are trivially forged by a non-browser client.
 * It stops casual bot-ID reuse on other websites; the rate limiter and the
 * monthly quota are what actually bound the cost.
 */
export async function verifyBotOrigin(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const botId = req.params.botId as string;

    const bot = await Bot.findById(botId).select('allowedDomains');
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

    if (!bot.allowedDomains || bot.allowedDomains.length === 0) {
      next();
      return;
    }

    const hostname =
      hostnameFromHeader(req.get('origin')) ??
      hostnameFromHeader(req.get('referer'));

    if (!hostname) {
      throw new AppError('This chatbot is not available from this page.', 403);
    }

    // Allow the exact host and any subdomain of it, so configuring
    // 'acme.com' also covers 'www.acme.com' and 'shop.acme.com'.
    const permitted = bot.allowedDomains.some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
    );

    if (!permitted) {
      throw new AppError('This chatbot is not available from this page.', 403);
    }

    next();
  } catch (error) {
    next(error);
  }
}
