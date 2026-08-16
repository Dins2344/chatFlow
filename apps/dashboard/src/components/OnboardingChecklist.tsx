import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Circle, ArrowRight } from 'lucide-react';
import type { DashboardStats } from '../types';

/**
 * Three-step activation checklist for new accounts.
 *
 * Progress is derived from real data rather than stored flags: a user who
 * creates a bot, adds a source, and gets their first message has objectively
 * activated, and dismissable checkboxes would drift out of step with that.
 *
 * It disappears once all three are done, so it never becomes permanent chrome
 * for established accounts.
 */
export function OnboardingChecklist({
  stats,
  firstBotId,
}: {
  stats: DashboardStats;
  firstBotId?: string;
}) {
  const steps = [
    {
      done: stats.botCount > 0,
      title: 'Create a chatbot',
      body: 'Give it a name and pick who answers.',
      to: '/bots',
      cta: 'Create a bot',
    },
    {
      done: stats.documentCount > 0,
      title: 'Add your content',
      body: 'Paste a page from your website, or upload a PDF.',
      to: firstBotId ? `/bots/${firstBotId}` : '/bots',
      cta: 'Add a source',
    },
    {
      done: stats.sessionCount > 0,
      title: 'Put it on your site',
      body: 'Copy the embed snippet into your website’s HTML.',
      to: firstBotId ? `/bots/${firstBotId}` : '/bots',
      cta: 'Get the snippet',
    },
  ];

  if (steps.every((s) => s.done)) return null;

  const completed = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-xl p-6"
    >
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="font-semibold text-surface-100">Get started</h2>
          <p className="text-sm text-surface-400 mt-0.5">
            {completed} of {steps.length} done — about five minutes total.
          </p>
        </div>
        <div className="flex gap-1.5">
          {steps.map((s, i) => (
            <span
              key={i}
              className={`w-8 h-1.5 rounded-full ${
                s.done ? 'bg-primary-500' : 'bg-surface-700'
              }`}
            />
          ))}
        </div>
      </div>

      <ol className="space-y-3">
        {steps.map((step) => {
          const isNext = step === next;
          return (
            <li
              key={step.title}
              className={`
                flex items-start gap-3.5 p-3.5 rounded-lg transition-colors
                ${isNext ? 'bg-surface-800/60' : ''}
              `}
            >
              {step.done ? (
                <span className="w-5 h-5 rounded-full bg-primary-600/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Check size={12} className="text-primary-400" />
                </span>
              ) : (
                <Circle
                  size={20}
                  className="text-surface-600 shrink-0 mt-0.5"
                  strokeWidth={1.5}
                />
              )}

              <div className="flex-1 min-w-0">
                <p
                  className={`text-sm font-medium ${
                    step.done
                      ? 'text-surface-500 line-through'
                      : 'text-surface-200'
                  }`}
                >
                  {step.title}
                </p>
                {!step.done && (
                  <p className="text-xs text-surface-500 mt-0.5">{step.body}</p>
                )}
              </div>

              {isNext && (
                <Link
                  to={step.to}
                  className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium text-primary-400 hover:text-primary-300 transition-colors"
                >
                  {step.cta} <ArrowRight size={13} />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </motion.div>
  );
}
