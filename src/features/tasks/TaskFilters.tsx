import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Priority, TaskSort } from './selectors';

const PRIORITY_PILLS: { id: Priority | null; label: string }[] = [
  { id: null, label: 'All' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

const SORT_OPTIONS: { id: TaskSort | null; label: string }[] = [
  { id: null, label: 'Default order' },
  { id: 'due', label: 'Due date' },
  { id: 'priority', label: 'Priority' },
  { id: 'newest', label: 'Newest' },
];

export function TaskFilters({
  priority,
  sort,
  onPriorityChange,
  onSortChange,
}: {
  priority: Priority | null;
  sort: TaskSort | null;
  onPriorityChange: (priority: Priority | null) => void;
  onSortChange: (sort: TaskSort | null) => void;
}) {
  const priorityLabelId = useId();
  const sortId = useId();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-labelledby={priorityLabelId} className="flex items-center gap-1.5">
        <span id={priorityLabelId} className="sr-only">
          Priority
        </span>
        {PRIORITY_PILLS.map((p) => {
          const pressed = priority === p.id;
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={pressed}
              onClick={() => onPriorityChange(p.id)}
              className={cn(
                'h-11 rounded-full px-3.5 text-sm font-medium transition-colors lg:h-8',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                pressed
                  ? 'bg-accent text-white'
                  : 'border border-border text-text-2 hover:bg-hover hover:text-text',
              )}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <label htmlFor={sortId} className="sr-only">
          Sort
        </label>
        <select
          id={sortId}
          value={sort ?? ''}
          onChange={(e) => onSortChange((e.target.value || null) as TaskSort | null)}
          className={cn(
            'h-11 appearance-none rounded-full border border-border bg-surface pr-9 pl-3.5 text-sm text-text-2 lg:h-8',
            'outline-none focus:border-accent focus:ring-3 focus:ring-accent/20',
          )}
        >
          {SORT_OPTIONS.map((s) => (
            <option key={s.label} value={s.id ?? ''}>
              {s.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted"
        />
      </div>
    </div>
  );
}
