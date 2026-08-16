import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ExternalLink, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { useBillingStatus } from '../hooks/useStats';
import { Button } from '../components/ui/Button';
import { UsageMeter } from '../components/UsageMeter';
import { PageLoader } from '../components/ui/Spinner';
import type { ApiResponse } from '../types';

const TIERS = [
  { id: 'starter', name: 'Starter', priceUsd: 29 },
  { id: 'pro', name: 'Pro', priceUsd: 79 },
] as const;

export function BillingPage() {
  const { data: billing, isLoading } = useBillingStatus();
  const [pending, setPending] = useState<string | null>(null);

  if (isLoading) return <PageLoader />;
  if (!billing) return null;

  /**
   * Both actions hand off to a Stripe-hosted page. We deliberately do not
   * build card forms, upgrade flows, or invoice views — Checkout and the
   * Customer Portal handle payment methods, tax, 3DS, proration, and
   * cancellation, and none of that is worth reimplementing.
   */
  const go = async (path: string, body?: unknown, key?: string) => {
    setPending(key ?? path);
    try {
      const { data } = await api.post<ApiResponse<{ url: string }>>(path, body);
      window.location.href = data.data.url;
    } catch (err) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Something went wrong';
      toast.error(message);
      setPending(null);
    }
  };

  const currentPlanId = billing.plan.id;

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-surface-100">Billing</h1>
        <p className="text-surface-400 text-sm mt-1">
          You are on the {billing.plan.name} plan.
          {billing.subscriptionStatus &&
            billing.subscriptionStatus !== 'active' && (
              <span className="text-amber-400">
                {' '}Subscription status: {billing.subscriptionStatus}.
              </span>
            )}
        </p>
      </div>

      {!billing.billingConfigured && (
        <div className="glass rounded-xl p-5 border-amber-500/30 flex gap-3">
          <AlertCircle size={18} className="text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="text-surface-200 font-medium">
              Billing is not configured on this server
            </p>
            <p className="text-surface-400 mt-1">
              Stripe keys are missing, so upgrades are unavailable and every
              account stays on the free plan.
            </p>
          </div>
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <UsageMeter billing={billing} />
      </motion.div>

      <div>
        <h2 className="font-semibold text-surface-200 mb-4">Plans</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {TIERS.map((tier) => {
            const isCurrent = currentPlanId === tier.id;
            return (
              <div key={tier.id} className="glass rounded-xl p-6 flex flex-col">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-semibold text-surface-100">
                    {tier.name}
                  </h3>
                  {isCurrent && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-primary-600/20 text-primary-300">
                      Current
                    </span>
                  )}
                </div>
                <p className="mt-2 mb-5">
                  <span className="text-3xl font-bold text-surface-100">
                    ${tier.priceUsd}
                  </span>
                  <span className="text-surface-500 text-sm"> /month</span>
                </p>
                <Button
                  className="w-full mt-auto"
                  variant={isCurrent ? 'secondary' : 'primary'}
                  disabled={
                    isCurrent ||
                    !billing.billingConfigured ||
                    pending !== null
                  }
                  onClick={() =>
                    go('/billing/checkout', { plan: tier.id }, tier.id)
                  }
                >
                  {isCurrent
                    ? 'Current plan'
                    : pending === tier.id
                      ? 'Redirecting…'
                      : `Upgrade to ${tier.name}`}
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {billing.hasBillingAccount && (
        <div className="glass rounded-xl p-6">
          <h3 className="font-semibold text-surface-200 mb-1">
            Manage subscription
          </h3>
          <p className="text-sm text-surface-400 mb-4">
            Update your card, download invoices, change plan, or cancel.
          </p>
          <Button
            variant="secondary"
            disabled={pending !== null}
            onClick={() => go('/billing/portal', undefined, 'portal')}
          >
            {pending === 'portal' ? 'Opening…' : 'Open billing portal'}
            <ExternalLink size={14} />
          </Button>
        </div>
      )}

      <div className="glass rounded-xl p-6">
        <h3 className="font-semibold text-surface-200 mb-3">
          Your {billing.plan.name} plan includes
        </h3>
        <ul className="space-y-2 text-sm">
          {[
            `${billing.plan.maxMessagesPerMonth.toLocaleString()} messages a month`,
            `${billing.plan.maxBots} chatbot${billing.plan.maxBots === 1 ? '' : 's'}`,
            `${billing.plan.maxDocumentsPerBot} sources per bot`,
            billing.plan.canRemoveBranding
              ? 'Remove ChatFlow branding'
              : 'ChatFlow badge shown on your widget',
          ].map((feature) => (
            <li key={feature} className="flex items-center gap-2.5">
              <Check size={15} className="text-primary-400 shrink-0" />
              <span className="text-surface-300">{feature}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
