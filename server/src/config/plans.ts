import { env } from './env.js';

export type PlanId = 'free' | 'starter' | 'pro';

export interface PlanLimits {
  id: PlanId;
  name: string;
  /** Display price in USD per month. Stripe is the source of truth for what is actually charged. */
  priceUsd: number;
  /** Maximum bots the account may own. */
  maxBots: number;
  /** Maximum assistant messages generated per calendar month, across all bots. */
  maxMessagesPerMonth: number;
  /** Maximum documents per bot. */
  maxDocumentsPerBot: number;
  /** Whether the "Powered by ChatFlow" badge can be removed from the widget. */
  canRemoveBranding: boolean;
  /** Days of chat history retained. Infinity means unlimited. */
  historyRetentionDays: number;
}

/**
 * The single source of truth for what each plan permits.
 *
 * Everything that enforces a limit reads from here — quota middleware, the bot
 * and document creation gates, and the dashboard's usage display. Adding a
 * limit means adding a field here, never a magic number at a call site.
 *
 * These are server-side values by design. The dashboard renders what the API
 * reports; it never decides entitlement itself.
 */
export const PLANS: Record<PlanId, PlanLimits> = {
  free: {
    id: 'free',
    name: 'Free',
    priceUsd: 0,
    maxBots: 1,
    maxMessagesPerMonth: 100,
    maxDocumentsPerBot: 3,
    canRemoveBranding: false,
    historyRetentionDays: 7,
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    priceUsd: 29,
    maxBots: 2,
    maxMessagesPerMonth: 2000,
    maxDocumentsPerBot: 25,
    canRemoveBranding: true,
    historyRetentionDays: 90,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceUsd: 79,
    maxBots: 10,
    maxMessagesPerMonth: 10000,
    maxDocumentsPerBot: 200,
    canRemoveBranding: true,
    historyRetentionDays: Infinity,
  },
};

export function getPlan(planId: PlanId | undefined): PlanLimits {
  return PLANS[planId ?? 'free'] ?? PLANS.free;
}

/**
 * Maps a Stripe price ID back to a plan.
 *
 * Webhooks tell us which price a customer subscribed to, not which plan we
 * call it, so this lookup is how a Stripe event becomes an entitlement change.
 * An unrecognised price must NOT silently grant a plan — callers treat null as
 * "unknown, do not upgrade".
 */
export function planFromStripePrice(priceId: string | null | undefined): PlanId | null {
  if (!priceId) return null;
  if (priceId === env.STRIPE_PRICE_STARTER) return 'starter';
  if (priceId === env.STRIPE_PRICE_PRO) return 'pro';
  return null;
}

export function stripePriceForPlan(planId: PlanId): string | null {
  if (planId === 'starter') return env.STRIPE_PRICE_STARTER || null;
  if (planId === 'pro') return env.STRIPE_PRICE_PRO || null;
  return null;
}
