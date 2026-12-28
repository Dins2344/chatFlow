import { Link } from 'react-router-dom';
import { useBots } from '../hooks/useBots';
import { useStats, useBillingStatus } from '../hooks/useStats';
import { useAuthStore } from '../stores/auth.store';
import { BotList } from '../components/BotList';
import { UsageMeter } from '../components/UsageMeter';
import { OnboardingChecklist } from '../components/OnboardingChecklist';
import { PageLoader } from '../components/ui/Spinner';

export function DashboardPage() {
  const { data: bots, isLoading } = useBots();
  const { data: stats } = useStats();
  const { data: billing } = useBillingStatus();
  const user = useAuthStore((s) => s.user);

  // Figures show a dash only while their query is genuinely in flight,
  // never as a permanent placeholder.
  const stat = (value: number | undefined) =>
    value === undefined ? '—' : value.toLocaleString();

  if (isLoading) return <PageLoader />;

  const figures = [
    { label: 'Bots', value: stats?.botCount ?? bots?.length },
    { label: 'Sources', value: stats?.documentCount },
    { label: 'Conversations', value: stats?.sessionCount },
    { label: 'Messages', value: stats?.messageCount },
  ];

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <h1 className="text-4xl font-semibold tracking-tight text-surface-50">
          Hello, {user?.name?.split(' ')[0]}
        </h1>
        <dl className="flex flex-wrap gap-x-9 gap-y-4">
          {figures.map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-surface-400">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums text-surface-50">
                {stat(value)}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      {stats && <OnboardingChecklist stats={stats} firstBotId={bots?.[0]?._id} />}

      {bots && bots.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-xl font-semibold text-surface-50">Your bots</h2>
            <Link to="/bots" className="link text-sm font-medium">
              See all bots
            </Link>
          </div>
          <BotList bots={bots.slice(0, 6)} />
        </section>
      )}

      {billing && <UsageMeter billing={billing} />}
    </div>
  );
}
