import { useId } from 'react';
import { format, parseISO } from 'date-fns';
import { NewTaskButton } from '@/features/tasks/NewTaskButton';
import { TaskList } from '@/features/tasks/TaskList';
import type { Task } from '@/features/tasks/useTasks';
import { formatDay, type IsoDate } from '@/lib/dates';

type CategoryInfo = { name: string; color: string; icon: string | null };

/** The selected day's tasks, with "Add task" due that day. */
export function DayPanel({
  date,
  today,
  tasks,
  categories,
  onOpen,
  onToggle,
}: {
  date: IsoDate;
  today: IsoDate;
  /** That day's tasks, already in order. */
  tasks: readonly Task[];
  categories: ReadonlyMap<string, CategoryInfo>;
  onOpen: (task: Task) => void;
  onToggle: (task: Task) => void;
}) {
  const titleId = useId();
  const long = format(parseISO(date), 'EEEE, MMMM d');
  const near = formatDay(date, today);
  // 'Today', 'Tomorrow' or 'Yesterday' as a small line above the date.
  const relative = ['Today', 'Tomorrow', 'Yesterday'].includes(near) ? near : null;

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          {relative ? <p className="text-sm font-medium text-accent">{relative}</p> : null}
          <h2 id={titleId} className="font-semibold">
            {long}
          </h2>
        </div>
        {tasks.length ? <NewTaskButton label="Add task" defaults={{ dueDate: date }} /> : null}
      </div>

      <TaskList
        tasks={tasks}
        categories={categories}
        today={today}
        onOpen={onOpen}
        onToggle={onToggle}
        empty={
          <div className="flex flex-col items-start gap-3 py-2">
            <p className="text-sm text-text-2">Nothing due on this day.</p>
            <NewTaskButton label="Add task on this day" defaults={{ dueDate: date }} />
          </div>
        }
      />
    </section>
  );
}
