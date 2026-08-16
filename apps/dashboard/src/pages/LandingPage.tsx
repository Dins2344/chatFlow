import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Bot,
  Globe,
  Code,
  MessageSquare,
  Check,
  ArrowRight,
} from 'lucide-react';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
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

export function LandingPage() {
  const { data: plans } = usePublicPlans();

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
    <div className="min-h-screen bg-surface-950">
      {/* Nav */}
      <header className="border-b border-surface-800/60">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary-600/15 flex items-center justify-center">
              <Bot size={18} className="text-primary-400" />
            </div>
            <span className="font-semibold text-surface-100">ChatFlow</span>
          </div>
          <nav className="flex items-center gap-2">
            <a
              href="#pricing"
              className="px-3 py-2 text-sm text-surface-400 hover:text-surface-200 transition-colors"
            >
              Pricing
            </a>
            <Link
              to="/login"
              className="px-3 py-2 text-sm text-surface-400 hover:text-surface-200 transition-colors"
            >
              Log in
            </Link>
            <Link to="/signup">
              <Button size="sm">Start free</Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 pt-20 pb-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-surface-100 leading-[1.1] max-w-3xl mx-auto">
            Turn your website into a{' '}
            <span className="gradient-text">support chatbot</span> in 5 minutes
          </h1>
          <p className="mt-6 text-lg text-surface-400 max-w-2xl mx-auto leading-relaxed">
            Point ChatFlow at your pages or upload your documents. It answers
            customer questions using only what you gave it — no invented
            policies, no made-up prices.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/signup">
              <Button size="lg">
                Start free <ArrowRight size={16} />
              </Button>
            </Link>
            <a href="#pricing">
              <Button size="lg" variant="secondary">
                See pricing
              </Button>
            </a>
          </div>
          <p className="mt-4 text-sm text-surface-600">
            No credit card required · 100 free messages a month
          </p>
        </motion.div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: <Globe size={22} />,
              title: 'Add your content',
              body: 'Paste a page from your website, or upload a PDF. Most businesses start with their FAQ or pricing page.',
            },
            {
              icon: <MessageSquare size={22} />,
              title: 'It learns your answers',
              body: 'We read the content and index it so the bot can quote your actual policies instead of guessing.',
            },
            {
              icon: <Code size={22} />,
              title: 'Paste one line of code',
              body: 'A single script tag puts the chat widget on your site. Match it to your brand colours in a click.',
            },
          ].map((step, i) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="glass rounded-xl p-6"
            >
              <div className="w-11 h-11 rounded-xl bg-primary-600/10 text-primary-400 flex items-center justify-center mb-4">
                {step.icon}
              </div>
              <h3 className="font-semibold text-surface-100 mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-surface-400 leading-relaxed">
                {step.body}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Embed snippet */}
      <section className="max-w-3xl mx-auto px-6 py-10">
        <p className="text-center text-sm text-surface-500 mb-4">
          This is the entire installation.
        </p>
        <pre className="bg-surface-950 rounded-xl p-5 text-sm font-mono text-surface-300 overflow-x-auto border border-surface-800">
{`<script
  src="https://app.chatflow.ai/widget/chatflow-widget.iife.js"
  data-bot-id="your-bot-id"
  defer>
</script>`}
        </pre>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-surface-100">
            Simple pricing
          </h2>
          <p className="mt-3 text-surface-400">
            Start free. Upgrade when your customers start using it.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans?.map((plan) => {
            const featured = plan.id === 'starter';
            return (
              <div
                key={plan.id}
                className={`
                  glass rounded-xl p-7 flex flex-col
                  ${featured ? 'border-primary-500/40 glow-sm' : ''}
                `}
              >
                {featured && (
                  <span className="self-start text-[11px] font-semibold uppercase tracking-wide px-2.5 py-1 rounded-md bg-primary-600/20 text-primary-300 mb-3">
                    Most popular
                  </span>
                )}
                <h3 className="font-semibold text-surface-100 text-lg">
                  {plan.name}
                </h3>
                <p className="mt-3 mb-6">
                  <span className="text-4xl font-bold text-surface-100">
                    ${plan.priceUsd}
                  </span>
                  <span className="text-surface-500 text-sm"> /month</span>
                </p>

                <ul className="space-y-2.5 text-sm flex-1">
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
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        size={15}
                        className="text-primary-400 mt-0.5 shrink-0"
                      />
                      <span className="text-surface-300">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Link to="/signup" className="mt-7">
                  <Button
                    className="w-full"
                    variant={featured ? 'primary' : 'secondary'}
                  >
                    {plan.priceUsd === 0 ? 'Start free' : `Choose ${plan.name}`}
                  </Button>
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-surface-800/60 mt-10">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Bot size={16} className="text-primary-400" />
            <span className="text-sm text-surface-500">
              © {new Date().getFullYear()} ChatFlow
            </span>
          </div>
          <div className="flex items-center gap-5 text-sm text-surface-500">
            <Link to="/login" className="hover:text-surface-300 transition-colors">
              Log in
            </Link>
            <Link to="/signup" className="hover:text-surface-300 transition-colors">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
