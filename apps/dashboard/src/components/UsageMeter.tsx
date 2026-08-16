import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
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
    pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-primary-500';

  const canUpgrade = plan.id !== 'pro';

  return (
    <div className="glass rounded-xl p-5">
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-sm text-surface-400">Messages this month</p>
          <p className="text-xl font-semibold text-surface-100 mt-0.5">
            {usage.messageCount.toLocaleString()}
            <span className="text-surface-500 text-base font-normal">
              {' '}/ {plan.maxMessagesPerMonth.toLocaleString()}
            </span>
          </p>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-lg bg-surface-800 text-surface-300 font-medium">
          {plan.name}
        </span>
      </div>

      <div className="h-2 rounded-full bg-surface-800 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className={`h-full rounded-full ${bar}`}
        />
      </div>

      <div className="flex items-center justify-between mt-3">
        <p className="text-xs text-surface-500">
          {usage.exceeded
            ? 'Limit reached — your bots have paused replying.'
            : `${usage.remaining.toLocaleString()} remaining`}
        </p>
        {canUpgrade && (pct >= 80 || usage.exceeded) && (
          <Link
            to="/billing"
            className="text-xs font-medium text-primary-400 hover:text-primary-300 transition-colors"
          >
            Upgrade →
          </Link>
        )}
      </div>
    </div>
  );
}
