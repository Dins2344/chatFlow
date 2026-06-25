import { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
}

export function Card({ children, className = '', hover = false, onClick }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={`
        glass rounded-xl p-5
        ${hover ? 'hover:border-primary-500/30 hover:glow-sm cursor-pointer transition-all duration-300' : ''}
        ${onClick ? 'cursor-pointer' : ''}
        ${className}
      `}
    >
      {children}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  trend?: { value: number; positive: boolean };
}

export function StatCard({ label, value, icon, trend }: StatCardProps) {
  return (
    <Card className="flex items-start justify-between">
      <div>
        <p className="text-sm text-surface-400 mb-1">{label}</p>
        <p className="text-2xl font-bold text-surface-100">{value}</p>
        {trend && (
          <p
            className={`text-xs mt-1 ${trend.positive ? 'text-emerald-400' : 'text-red-400'}`}
          >
            {trend.positive ? '↑' : '↓'} {Math.abs(trend.value)}%
          </p>
        )}
      </div>
      <div className="p-3 rounded-xl bg-primary-600/10 text-primary-400">
        {icon}
      </div>
    </Card>
  );
}
