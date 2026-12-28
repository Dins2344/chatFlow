import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { buttonClass } from './ui/buttonClass';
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
    <section className="panel p-6 sm:p-8">
      <h2 className="text-xl font-semibold text-surface-50">Get your chatbot live</h2>
      <p className="mt-1 text-surface-300">
        {completed} of {steps.length} steps done
      </p>

      <ol className="mt-7">
        {steps.map((step, i) => {
          const isNext = step === next;
          return (
            <li key={step.title} className="relative flex gap-4 pb-7 last:pb-0">
              {i < steps.length - 1 && (
                <span
                  className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${
                    step.done ? 'bg-primary-500' : 'bg-surface-700'
                  }`}
                />
              )}
              <span
                className={`relative grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                  step.done
                    ? 'bg-primary-600 text-white'
                    : isNext
                      ? 'border-2 border-primary-400 text-surface-50'
                      : 'border-2 border-surface-700 text-surface-400'
                }`}
              >
                {step.done ? <Check size={15} aria-label="Done" /> : i + 1}
              </span>

              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
                <div>
                  <p
                    className={`font-semibold leading-7 ${
                      step.done ? 'text-surface-400' : 'text-surface-100'
                    }`}
                  >
                    {step.title}
                  </p>
                  {!step.done && <p className="text-sm text-surface-300">{step.body}</p>}
                </div>
                {isNext && (
                  <Link to={step.to} className={buttonClass('primary', 'sm')}>
                    {step.cta}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
