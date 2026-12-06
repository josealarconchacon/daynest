import type { ReactNode } from 'react';
import { LoadError, Skeleton } from '@/components';
import type { IsoDate } from '@/lib/dates';
import { TaskRow } from './TaskRow';
import type { UnsavedTask } from './useQuickAdd';
import type { Task } from './useTasks';

type CategoryInfo = { name: string; color: string; icon: string | null };

export function TaskList({
  tasks,
  categories,
  today,
  loading = false,
  error = false,
  onRetry,
  empty,
  onToggle,
  onOpen,
  unsaved,
}: {
  tasks: readonly Task[];
  /** Category details by id, for each row's category chip. */
  categories: ReadonlyMap<string, CategoryInfo>;
  today: IsoDate;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  /** Shown when there are no tasks (each view has its own copy). */
  empty: ReactNode;
  onToggle?: (task: Task) => void;
  onOpen?: (task: Task) => void;
  /** QuickAdd rows the server doesn't have yet, by task id. */
  unsaved?: ReadonlyMap<string, Pick<UnsavedTask, 'status' | 'retry' | 'discard'>>;
}) {
  if (loading) return <Skeleton rows={4} />;
  if (error) {
    return <LoadError message="We couldn't load your tasks." onRetry={() => onRetry?.()} />;
  }
  if (tasks.length === 0) return <>{empty}</>;

  return (
    <ul className="flex flex-col gap-0.5">
      {tasks.map((task) => {
        const pending = unsaved?.get(task.id);
        return (
          <li key={task.id}>
            <TaskRow
              task={task}
              category={task.category_id ? categories.get(task.category_id) : undefined}
              today={today}
              onToggle={onToggle ? () => onToggle(task) : undefined}
              onOpen={onOpen ? () => onOpen(task) : undefined}
              // REVIEW: this only renames retry→onRetry. Make the names match so `pending` passes straight through.
              save={
                pending
                  ? { status: pending.status, onRetry: pending.retry, onDiscard: pending.discard }
                  : undefined
              }
            />
          </li>
        );
      })}
    </ul>
  );
}
