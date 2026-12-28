import { Link } from 'react-router-dom';
import type { BillingStatus } from '../types';

/**
 * Month-to-date message usage against the plan's allowance.
 *
 * Doubles as the upgrade prompt: a customer who can see they are at 82% is
 * far more likely to upgrade before they hit the wall than one who discovers
 * the limit when their widget stops answering.
 */
export function UsageMeter({ billing }: { billing: BillingStatus }) {
  const { usage, plan } = billing;
  const pct = plan.maxMessagesPerMonth
    ? Math.min(100, Math.round((usage.messageCount / plan.maxMessagesPerMonth) * 100))
    : 0;

  // Colour shifts before the limit, not at it — a warning that only appears
  // once service has stopped is not a warning.
  const bar =
    pct >= 100 ? 'bg-rose-400' : pct >= 80 ? 'bg-orange-300' : 'bg-primary-500';

  const canUpgrade = plan.id !== 'pro';

  return (
    <section className="panel p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold text-surface-50">Messages this month</h2>
        <p className="tabular-nums text-surface-300">
          <span className="font-semibold text-surface-50">
            {usage.messageCount.toLocaleString()}
          </span>{' '}
          of {plan.maxMessagesPerMonth.toLocaleString()} on {plan.name}
        </p>
      </div>

      <div
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface-800"
        role="progressbar"
        aria-label="Messages used this month"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out-expo ${bar}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-4 text-sm">
        <p className={usage.exceeded ? 'text-rose-300' : 'text-surface-400'}>
          {usage.exceeded
            ? 'Limit reached. Your bots have paused replying.'
            : `${usage.remaining.toLocaleString()} left`}
        </p>
        {canUpgrade && (pct >= 80 || usage.exceeded) && (
          <Link to="/billing" className="link font-medium">
            Upgrade plan
          </Link>
        )}
      </div>
    </section>
  );
}
