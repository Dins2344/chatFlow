import { useBots } from '../hooks/useBots';
import { useStats, useBillingStatus } from '../hooks/useStats';
import { StatCard } from '../components/ui/Card';
import { UsageMeter } from '../components/UsageMeter';
import { OnboardingChecklist } from '../components/OnboardingChecklist';
import { PageLoader } from '../components/ui/Spinner';
import { Bot, FileText, MessageSquare, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../stores/auth.store';

export function DashboardPage() {
  const { data: bots, isLoading } = useBots();
  const { data: stats } = useStats();
  const { data: billing } = useBillingStatus();
  const user = useAuthStore((s) => s.user);

  // Stat tiles show a dash only while their query is genuinely in flight,
  // never as a permanent placeholder.
  const stat = (value: number | undefined) =>
    value === undefined ? '—' : value.toLocaleString();

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-8">
      {/* Welcome header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-1"
      >
        <h1 className="text-3xl font-bold text-surface-100">
          Welcome back, <span className="gradient-text">{user?.name?.split(' ')[0]}</span>
        </h1>
        <p className="text-surface-400">
          Here's what's happening with your chatbots
        </p>
      </motion.div>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <StatCard
          label="Total Bots"
          value={stat(stats?.botCount ?? bots?.length)}
          icon={<Bot size={22} />}
        />
        <StatCard
          label="Documents"
          value={stat(stats?.documentCount)}
          icon={<FileText size={22} />}
        />
        <StatCard
          label="Chat Sessions"
          value={stat(stats?.sessionCount)}
          icon={<MessageSquare size={22} />}
        />
        <StatCard
          label="Messages"
          value={stat(stats?.messageCount)}
          icon={<Zap size={22} />}
        />
      </motion.div>

      {stats && (
        <OnboardingChecklist stats={stats} firstBotId={bots?.[0]?._id} />
      )}

      {billing && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <UsageMeter billing={billing} />
        </motion.div>
      )}

      {/* Recent bots */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-surface-200">Your Bots</h2>
          <Link
            to="/bots"
            className="text-sm text-primary-400 hover:text-primary-300 transition-colors"
          >
            View all →
          </Link>
        </div>

        {bots && bots.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bots.slice(0, 6).map((bot) => (
              <Link
                key={bot._id}
                to={`/bots/${bot._id}`}
                className="glass rounded-xl p-5 hover:border-primary-500/30 hover:glow-sm transition-all duration-300 block"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-600/15 flex items-center justify-center text-primary-400">
                    <Bot size={20} />
                  </div>
                  <div>
                    <h3 className="font-medium text-surface-100">{bot.name}</h3>
                    <p className="text-xs text-surface-500 capitalize">{bot.model}</p>
                  </div>
                </div>
                {bot.description && (
                  <p className="text-sm text-surface-400 line-clamp-2">
                    {bot.description}
                  </p>
                )}
              </Link>
            ))}
          </div>
        ) : (
          <div className="glass rounded-xl p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-primary-600/10 flex items-center justify-center mx-auto mb-4">
              <Bot size={28} className="text-primary-400" />
            </div>
            <h3 className="text-lg font-medium text-surface-200 mb-2">
              No bots yet
            </h3>
            <p className="text-surface-400 mb-6">
              Create your first AI chatbot to get started
            </p>
            <Link
              to="/bots"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-500 text-white font-medium transition-colors"
            >
              <Zap size={16} /> Create Bot
            </Link>
          </div>
        )}
      </motion.div>
    </div>
  );
}
