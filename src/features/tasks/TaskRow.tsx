import { useRef } from 'react';
import { Check } from 'lucide-react';
import { CategoryBadge } from '@/features/categories/CategoryBadge';
import { formatDue, type IsoDate } from '@/lib/dates';
import { cn } from '@/lib/cn';
import { isOpen } from './selectors';
import type { Task } from './useTasks';

const PRIORITY_PILL = {
  high: { label: 'High', className: 'bg-prio-high-bg text-prio-high' },
  low: { label: 'Low', className: 'bg-prio-low-bg text-prio-low' },
} as const;

const pill = 'rounded-full px-2 py-0.5 text-xs font-medium';
// 44 px tall on touch screens (§3 accessibility), compact on desktop.
const rowAction =
  'inline-flex min-h-11 items-center rounded-sm px-2 lg:min-h-8 font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent';

function pop(el: HTMLElement | null) {
  // jsdom and old browsers have no animate(); the pop is decoration, so skip it there.
  if (!el || typeof el.animate !== 'function') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }], {
    duration: 320,
    easing: 'ease-out',
  });
}

export function TaskRow({
  task,
  category,
  today,
  onToggle: toggleHandler,
  onOpen: openHandler,
  save,
}: {
  task: Task;
  category?: { name: string; color: string; icon: string | null };
  today: IsoDate;
  onToggle?: () => void;
  onOpen?: () => void;
  save?: { status: 'saving' | 'failed'; onRetry: () => void; onDiscard: () => void };
}) {
  // A row the server doesn't have can't be completed or edited yet.
  const onToggle = save ? undefined : toggleHandler;
  const onOpen = save ? undefined : openHandler;
  const done = !isOpen(task);
  const overdue = !done && task.due_date !== null && task.due_date < today;
  const due = formatDue(task.due_date, task.due_time, today);
  const priority = task.priority === 'medium' ? null : PRIORITY_PILL[task.priority];
  const circleRef = useRef<HTMLSpanElement>(null);

  function toggle() {
    // Pop only when completing, not when reopening.
    if (!done) pop(circleRef.current);
    onToggle?.();
  }

  const circle = (
    <span
      ref={circleRef}
      className={cn(
        'grid size-[26px] place-items-center rounded-full border-2 transition-colors duration-180 ease-out lg:size-[22px]',
        done ? 'border-accent bg-accent text-white' : 'border-border-strong',
      )}
    >
      {done ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : null}
    </span>
  );

  const body = (
    <>
      <span className={cn('block truncate text-sm font-medium', done && 'text-muted line-through')}>
        {task.title}
      </span>
      {due || category || priority || task.status === 'in_progress' ? (
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          {due ? <span className={cn(overdue && 'font-medium text-danger')}>{due}</span> : null}
          {category ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <CategoryBadge color={category.color} icon={category.icon} size="sm" />
              <span className="truncate">{category.name}</span>
            </span>
          ) : null}
          {priority ? <span className={cn(pill, priority.className)}>{priority.label}</span> : null}
          {task.status === 'in_progress' ? (
            <span className={cn(pill, 'bg-status-progress-bg text-status-progress')}>
              In progress
            </span>
          ) : null}
        </span>
      ) : null}
      {save?.status === 'saving' ? (
        <span className="mt-1 block text-[13px] text-muted">Saving…</span>
      ) : null}
    </>
  );

  return (
    <div
      className={cn(
        'flex min-h-[60px] items-center gap-3 rounded-md border border-transparent px-3 py-2 hover:border-border lg:min-h-14',
        save?.status === 'saving' && 'opacity-70',
      )}
    >
      {onToggle ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={task.title}
          onClick={toggle}
          className="-m-2.5 grid shrink-0 place-items-center rounded-full p-2.5 focus-visible:outline-2 focus-visible:outline-accent"
        >
          {circle}
        </button>
      ) : (
        <span aria-hidden className="shrink-0">
          {circle}
        </span>
      )}

      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {body}
        </button>
      ) : (
        <div className="min-w-0 flex-1">{body}</div>
      )}

      {save?.status === 'failed' ? (
        <span className="flex shrink-0 items-center gap-1 text-[13px]">
          <span className="font-medium text-danger">Not saved</span>
          <button
            type="button"
            onClick={save.onRetry}
            aria-label={`Retry saving ${task.title}`}
            className={rowAction}
          >
            Retry
          </button>
          <button
            type="button"
            onClick={save.onDiscard}
            aria-label={`Discard ${task.title}`}
            className={rowAction}
          >
            Discard
          </button>
        </span>
      ) : null}
    </div>
  );
}
