import { Check, CircleAlert, Clock, ScanText, type LucideIcon } from 'lucide-react';

const statuses: Record<string, { icon: LucideIcon; label: string; className: string }> = {
  pending: { icon: Clock, label: 'Waiting', className: 'text-surface-300' },
  processing: { icon: ScanText, label: 'Reading', className: 'text-signal' },
  completed: { icon: Check, label: 'Ready', className: 'text-emerald-300' },
  failed: { icon: CircleAlert, label: 'Failed', className: 'text-rose-300' },
};

export function StatusBadge({ status }: { status: string }) {
  const { icon: Icon, label, className } = statuses[status] ?? {
    icon: Clock,
    label: status,
    className: 'text-surface-300',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${className}`}>
      <Icon size={15} aria-hidden="true" />
      {label}
    </span>
  );
}
