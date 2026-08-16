import Stripe from 'stripe';
import { User, type IUser } from '../../models/user.model.js';
import { env } from '../../config/env.js';
import {
  getPlan,
  planFromStripePrice,
  stripePriceForPlan,
  type PlanId,
} from '../../config/plans.js';
import { AppError } from '../../middleware/error-handler.js';
import { createLogger } from '../../utils/logger.js';

const logger = createLogger('BillingService');

let stripeClient: Stripe | null = null;

/**
 * Lazily constructs the Stripe client.
 *
 * Billing config is optional so the app still boots for local development
 * without it. Failing here with a clear 503 beats crashing the whole server at
 * startup because someone has no Stripe account yet.
 */
function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(
      'Billing is not configured on this server.',
      503
    );
  }
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}

export function isBillingConfigured(): boolean {
  return Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
}

export class BillingService {
  /**
   * Returns the user's Stripe customer, creating one on first use.
   * The ID is persisted so a customer is never duplicated across checkouts.
   */
  private async ensureCustomer(user: IUser): Promise<string> {
    if (user.stripeCustomerId) {
      return user.stripeCustomerId;
    }

    const stripe = getStripe();
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.name,
      // Lets a webhook find the account even if our DB write below fails.
      metadata: { userId: user._id.toString() },
    });

    user.stripeCustomerId = customer.id;
    await user.save();

    return customer.id;
  }

  /** Creates a Checkout session for a paid plan and returns its hosted URL. */
  async createCheckoutSession(userId: string, planId: PlanId): Promise<string> {
    if (planId === 'free') {
      throw new AppError('The free plan does not require checkout.', 400);
    }

    const priceId = stripePriceForPlan(planId);
    if (!priceId) {
      throw new AppError(`No Stripe price configured for the ${planId} plan.`, 503);
    }

    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const customerId = await this.ensureCustomer(user);
    const stripe = getStripe();

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${env.APP_URL}/dashboard?checkout=success`,
      cancel_url: `${env.APP_URL}/dashboard?checkout=cancelled`,
      // Echoed back on the webhook so the event maps to an account even if
      // the customer lookup ever fails.
      client_reference_id: user._id.toString(),
      subscription_data: {
        metadata: { userId: user._id.toString() },
      },
    });

    if (!session.url) {
      throw new AppError('Stripe did not return a checkout URL.', 502);
    }

    return session.url;
  }

  /**
   * Creates a Customer Portal session.
   * The portal handles upgrades, downgrades, cancellation, payment methods,
   * and invoices — all the billing UI we deliberately do not build ourselves.
   */
  async createPortalSession(userId: string): Promise<string> {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    if (!user.stripeCustomerId) {
      throw new AppError('No billing account yet. Subscribe to a plan first.', 400);
    }

    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${env.APP_URL}/dashboard`,
    });

    return session.url;
  }

  /**
   * Verifies a webhook's signature and returns the parsed event.
   *
   * `payload` MUST be the raw request body. Express's JSON parser reserializes
   * the body, which changes the bytes and makes every signature fail — hence
   * the express.raw() mount in app.ts.
   */
  constructEvent(payload: Buffer, signature: string): Stripe.Event {
    if (!env.STRIPE_WEBHOOK_SECRET) {
      throw new AppError('Webhook secret is not configured.', 503);
    }
    const stripe = getStripe();
    try {
      return stripe.webhooks.constructEvent(
        payload,
        signature,
        env.STRIPE_WEBHOOK_SECRET
      );
    } catch (error) {
      // A bad signature means the request did not come from Stripe.
      throw new AppError(
        `Webhook signature verification failed: ${(error as Error).message}`,
        400
      );
    }
  }

  /**
   * Applies a verified Stripe event to our own state.
   *
   * Only three events matter for entitlement. Everything else is acknowledged
   * and ignored — returning a non-2xx for an event we do not handle would make
   * Stripe retry it forever.
   */
  async handleEvent(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode !== 'subscription') break;
        // The session itself carries no price, so read the subscription it
        // created to learn which plan was actually bought.
        const subscriptionId =
          typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription?.id;
        if (!subscriptionId) break;

        const stripe = getStripe();
        const subscription =
          await stripe.subscriptions.retrieve(subscriptionId);
        await this.applySubscription(subscription);
        break;
      }

      case 'customer.subscription.updated': {
        await this.applySubscription(event.data.object as Stripe.Subscription);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const user = await this.findUserForSubscription(subscription);
        if (!user) break;

        user.plan = 'free';
        user.subscriptionStatus = subscription.status;
        user.stripeSubscriptionId = undefined;
        await user.save();

        logger.info(`Downgraded ${user.email} to free (subscription deleted)`);
        break;
      }

      default:
        logger.debug(`Ignoring unhandled Stripe event: ${event.type}`);
    }
  }

  /**
   * Resolves a subscription to a local user.
   * Prefers the metadata we set at checkout, then falls back to the customer
   * ID, so a webhook still lands even if metadata is missing.
   */
  private async findUserForSubscription(
    subscription: Stripe.Subscription
  ): Promise<IUser | null> {
    const userId = subscription.metadata?.userId;
    if (userId) {
      const byId = await User.findById(userId);
      if (byId) return byId;
    }

    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer?.id;
    if (!customerId) return null;

    return User.findOne({ stripeCustomerId: customerId });
  }

  /** Writes a subscription's plan and status onto the owning account. */
  private async applySubscription(
    subscription: Stripe.Subscription
  ): Promise<void> {
    const user = await this.findUserForSubscription(subscription);
    if (!user) {
      logger.warn(
        `No local user for Stripe subscription ${subscription.id}; ignoring.`
      );
      return;
    }

    const item = subscription.items.data[0];
    const planId = planFromStripePrice(item?.price?.id);

    if (!planId) {
      // An unrecognised price must never silently grant entitlement.
      logger.warn(
        `Unrecognised Stripe price ${item?.price?.id} on subscription ${subscription.id}; leaving plan unchanged.`
      );
      return;
    }

    // Only an active-ish subscription grants the paid plan. Stripe keeps a
    // cancelled subscription 'active' until the period ends, which is exactly
    // the behaviour we want — access lasts through what was paid for.
    const entitled =
      subscription.status === 'active' || subscription.status === 'trialing';

    user.plan = entitled ? planId : 'free';
    user.stripeSubscriptionId = subscription.id;
    user.subscriptionStatus = subscription.status;

    const periodEnd = item?.current_period_end;
    if (periodEnd) {
      user.currentPeriodEnd = new Date(periodEnd * 1000);
    }

    await user.save();

    logger.info(
      `${user.email} -> plan=${user.plan} status=${subscription.status}`
    );
  }

  /** The account's plan and billing status, for the dashboard. */
  async getStatus(userId: string) {
    const user = await User.findById(userId).select(
      'plan subscriptionStatus currentPeriodEnd stripeCustomerId'
    );
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const plan = getPlan(user.plan);

    return {
      plan: {
        id: plan.id,
        name: plan.name,
        priceUsd: plan.priceUsd,
        maxBots: plan.maxBots,
        maxMessagesPerMonth: plan.maxMessagesPerMonth,
        maxDocumentsPerBot: plan.maxDocumentsPerBot,
        canRemoveBranding: plan.canRemoveBranding,
      },
      subscriptionStatus: user.subscriptionStatus ?? null,
      currentPeriodEnd: user.currentPeriodEnd ?? null,
      hasBillingAccount: Boolean(user.stripeCustomerId),
      billingConfigured: isBillingConfigured(),
    };
  }
}
