import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy } from 'lucide-react';
import { api } from '../lib/api';
import { Logo } from '../components/Logo';
import { SourceTrace } from '../components/SourceTrace';
import { buttonClass } from '../components/ui/buttonClass';
import type { ApiResponse } from '../types';

interface PublicPlan {
  id: 'free' | 'starter' | 'pro';
  name: string;
  priceUsd: number;
  maxBots: number;
  maxMessagesPerMonth: number;
  maxDocumentsPerBot: number;
  canRemoveBranding: boolean;
  historyRetentionDays: number | null;
}

/**
 * Pricing comes from the server's PLANS config, not from copy pasted here.
 * A marketing page that advertises limits the server does not enforce is how
 * you end up promising 2,000 messages and delivering 100.
 */
function usePublicPlans() {
  return useQuery({
    queryKey: ['plans'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<{ plans: PublicPlan[] }>>(
        '/billing/plans'
      );
      return data.data.plans;
    },
    staleTime: 5 * 60_000,
  });
}

const steps = [
  {
    title: 'Add your content',
    body: 'Paste a page from your website or upload a PDF. Most businesses start with their FAQ or pricing page.',
  },
  {
    title: 'Try it yourself',
    body: 'Ask the questions your customers ask, and see which passages each answer was based on.',
  },
  {
    title: 'Put it on your site',
    body: 'Paste one script tag into your site and set the chat window to your brand colour.',
  },
];

function EmbedSnippet() {
  const [copied, setCopied] = useState(false);
  const origin = window.location.origin;
  const code = `<script
  src="${origin}/widget/chatflow-widget.iife.js"
  data-bot-id="your-bot-id"
  data-api-url="${origin}"
  defer>
</script>`;

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="panel min-w-0 overflow-hidden">
      <div className="flex justify-end p-2 pb-0">
        <button type="button" onClick={copy} className={buttonClass('ghost', 'sm')}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto px-6 pb-6 pt-1 font-mono text-sm leading-relaxed text-surface-200">
        {code}
      </pre>
    </div>
  );
}

export function LandingPage() {
  const { data: plans, isError } = usePublicPlans();

  // The strongest sales asset we have is the product working. Load our own
  // widget on this page so a visitor can interrogate it before signing up.
  const demoBotId = import.meta.env.VITE_DEMO_BOT_ID as string | undefined;
  useEffect(() => {
    if (!demoBotId) return;
    const script = document.createElement('script');
    script.src = `${window.location.origin}/widget/chatflow-widget.iife.js`;
    script.setAttribute('data-bot-id', demoBotId);
    script.setAttribute('data-api-url', window.location.origin);
    script.defer = true;
    document.body.appendChild(script);
    return () => {
      script.remove();
      document.getElementById('chatflow-widget-root')?.remove();
    };
  }, [demoBotId]);

  return (
    <div className="min-h-screen overflow-x-clip">
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-6">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-3">
          <a href="#pricing" className={`${buttonClass('ghost', 'sm')} max-sm:hidden`}>
            Pricing
          </a>
          <Link to="/login" className={buttonClass('ghost', 'sm')}>
            Sign in
          </Link>
          <Link to="/signup" className={buttonClass('primary', 'sm')}>
            Start free
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pt-12 pb-20 sm:pt-20">
          <h1 className="max-w-[22ch] text-[clamp(2.6rem,7vw,5rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-surface-50">
            A chatbot that answers from your own pages
          </h1>
          <div className="mt-7 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-[54ch] text-lg leading-relaxed text-surface-300">
              Give ChatFlow your website or documents. When a customer asks
              something, it answers from the passage that covers it, and it's
              set up to say so when nothing does.
            </p>
            <div className="shrink-0 lg:text-right">
              <Link to="/signup" className={buttonClass('primary', 'lg')}>
                Start free
              </Link>
              <p className="mt-3 text-sm text-surface-400">
                100 messages a month, no card needed
              </p>
            </div>
          </div>

          <div className="mt-16 sm:mt-20">
            <SourceTrace />
          </div>
        </section>

        <section className="bg-surface-900 py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl gap-14 px-6 lg:grid-cols-2 lg:gap-20">
            <div>
              <h2 className="text-3xl font-semibold text-surface-50 sm:text-4xl">
                From your FAQ page to a working chat
              </h2>
              <ol className="mt-10">
                {steps.map((step, i) => (
                  <li key={step.title} className="relative flex gap-5 pb-9 last:pb-0">
                    {i < steps.length - 1 && (
                      <span className="absolute left-[15px] top-8 bottom-0 w-0.5 bg-surface-700" />
                    )}
                    <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-primary-600 text-sm font-semibold text-white">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="text-lg font-semibold leading-8 text-surface-50">
                        {step.title}
                      </h3>
                      <p className="mt-1 max-w-[46ch] leading-relaxed text-surface-300">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="min-w-0 self-end">
              <p className="mb-4 text-surface-300">
                This is the whole installation. Your own bot ID is filled in for
                you once you create a bot.
              </p>
              <EmbedSnippet />
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
          <h2 className="text-3xl font-semibold text-surface-50 sm:text-4xl">
            Start free, upgrade when you need more
          </h2>
          {isError && (
            <p className="mt-6 text-surface-300">
              Prices couldn't be loaded. Refresh the page to try again.
            </p>
          )}
          {plans && (
            <div className="panel mt-10 grid divide-y divide-surface-700/60 md:grid-cols-3 md:divide-x md:divide-y-0">
              {plans.map((plan) => (
                <div key={plan.id} className="flex flex-col p-7 lg:p-9">
                  <h3 className="text-lg font-semibold text-surface-100">{plan.name}</h3>
                  <p className="mt-3 text-surface-400">
                    <span className="font-display text-5xl font-semibold tracking-tight text-surface-50">
                      ${plan.priceUsd}
                    </span>{' '}
                    a month
                  </p>
                  <ul className="mt-7 mb-9 flex-1 space-y-3 text-surface-300">
                    {[
                      `${plan.maxMessagesPerMonth.toLocaleString()} messages a month`,
                      `${plan.maxBots} chatbot${plan.maxBots === 1 ? '' : 's'}`,
                      `${plan.maxDocumentsPerBot} sources per bot`,
                      plan.canRemoveBranding
                        ? 'Remove ChatFlow branding'
                        : 'ChatFlow badge shown',
                      plan.historyRetentionDays === null
                        ? 'Unlimited chat history'
                        : `${plan.historyRetentionDays} days of chat history`,
                    ].map((feature) => (
                      <li key={feature} className="flex items-start gap-3">
                        <Check
                          size={17}
                          className="mt-1 shrink-0 text-primary-400"
                          aria-hidden="true"
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/signup"
                    className={buttonClass(plan.id === 'starter' ? 'primary' : 'secondary')}
                  >
                    {plan.priceUsd === 0 ? 'Start free' : `Choose ${plan.name}`}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-surface-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-surface-400">
          <Logo size={26} />
          <div className="flex gap-6">
            <Link to="/login" className="hover:text-surface-100">Sign in</Link>
            <Link to="/signup" className="hover:text-surface-100">Create an account</Link>
            <span>© {new Date().getFullYear()} ChatFlow</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
