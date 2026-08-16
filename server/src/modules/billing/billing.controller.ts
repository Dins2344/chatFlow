import { Request, Response, NextFunction } from 'express';
import { BillingService } from './billing.service.js';
import { UsageService } from '../usage/usage.service.js';
import { PLANS } from '../../config/plans.js';
import { AppError } from '../../middleware/error-handler.js';
import { createLogger } from '../../utils/logger.js';
import type { AuthRequest } from '../auth/auth.middleware.js';

const logger = createLogger('BillingController');
const billingService = new BillingService();
const usageService = new UsageService();

export class BillingController {
  /** Starts a Stripe Checkout session and returns its hosted URL. */
  async createCheckout(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const url = await billingService.createCheckoutSession(
        req.userId as string,
        req.body.plan
      );
      res.json({ status: 'success', data: { url } });
    } catch (error) {
      next(error);
    }
  }

  /** Starts a Stripe Customer Portal session and returns its hosted URL. */
  async createPortal(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const url = await billingService.createPortalSession(req.userId as string);
      res.json({ status: 'success', data: { url } });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Public: the plan catalogue for the pricing page.
   *
   * Served from the same PLANS config the limits are enforced from, so the
   * marketing page can never advertise a number the server does not honour.
   */
  async listPlans(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      res.json({
        status: 'success',
        data: {
          plans: Object.values(PLANS).map((plan) => ({
            id: plan.id,
            name: plan.name,
            priceUsd: plan.priceUsd,
            maxBots: plan.maxBots,
            maxMessagesPerMonth: plan.maxMessagesPerMonth,
            maxDocumentsPerBot: plan.maxDocumentsPerBot,
            canRemoveBranding: plan.canRemoveBranding,
            historyRetentionDays: Number.isFinite(plan.historyRetentionDays)
              ? plan.historyRetentionDays
              : null,
          })),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Current plan, subscription status, and month-to-date usage. */
  async getStatus(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.userId as string;
      const [billing, usage] = await Promise.all([
        billingService.getStatus(userId),
        usageService.getSnapshot(userId),
      ]);

      res.json({
        status: 'success',
        data: {
          ...billing,
          usage: {
            period: usage.period,
            messageCount: usage.messageCount,
            limit: usage.limit,
            remaining: usage.remaining,
            exceeded: usage.exceeded,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Stripe webhook receiver.
   *
   * Two rules govern this handler:
   *
   * 1. `req.body` here is a raw Buffer, not parsed JSON. Signature
   *    verification hashes the exact bytes Stripe sent, and Express's JSON
   *    parser reserializes them — see the express.raw() mount in app.ts.
   *
   * 2. Acknowledge with 200 as long as the signature is valid, even if our own
   *    processing throws. A non-2xx makes Stripe retry the event on a backoff
   *    for days; if our handler has a bug, retries will not fix it and the
   *    retry storm buries the real error. Failures are logged for replay from
   *    the Stripe dashboard instead.
   */
  async handleWebhook(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const signature = req.get('stripe-signature');
    if (!signature) {
      next(new AppError('Missing stripe-signature header', 400));
      return;
    }

    let event;
    try {
      event = billingService.constructEvent(req.body as Buffer, signature);
    } catch (error) {
      // Unverified: this did not come from Stripe. Reject it.
      next(error);
      return;
    }

    try {
      await billingService.handleEvent(event);
    } catch (error) {
      logger.error(
        `Failed handling Stripe event ${event.id} (${event.type}): ${(error as Error).message}`
      );
    }

    res.json({ received: true });
  }
}
