import { Link } from 'react-router';
import { cn } from '@/lib/cn';
import type { DashboardStats } from './stats';

const CARDS: { key: keyof DashboardStats; label: string; to: string }[] = [
  { key: 'dueToday', label: 'Due today', to: 'today' },
  { key: 'pending', label: 'Pending', to: 'all' },
  { key: 'completed', label: 'Completed', to: 'completed' },
  { key: 'overdue', label: 'Overdue', to: 'overdue' },
];

/** Four numbers; each card opens its list. Paths are relative to the workspace (`/w/:id`). */
export function StatCards({ stats }: { stats: DashboardStats }) {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map(({ key, label, to }) => {
        const value = stats[key];
        // Overdue turns red only when there is something late.
        const alert = key === 'overdue' && value > 0;
        return (
          <li key={key}>
            <Link
              to={to}
              className={cn(
                'flex flex-col gap-1 rounded-lg border border-border bg-surface p-4 transition-colors',
                'hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              )}
            >
              <span className="text-sm text-text-2">{label}</span>
              <span
                className={cn(
                  'font-display text-[28px] leading-none font-semibold tabular-nums',
                  alert && 'text-danger',
                )}
              >
                {value}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
