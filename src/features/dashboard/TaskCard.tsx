import { useId } from 'react';
import { Link } from 'react-router';
import { TaskList } from '@/features/tasks/TaskList';
import type { Task } from '@/features/tasks/useTasks';
import type { IsoDate } from '@/lib/dates';

type CategoryInfo = { name: string; color: string; icon: string | null };

/** A titled card with a short task list, e.g. the Dashboard's Upcoming and Recently changed. */
export function TaskCard({
  title,
  tasks,
  categories,
  today,
  empty,
  seeAll,
  onOpen,
}: {
  title: string;
  tasks: readonly Task[];
  categories: ReadonlyMap<string, CategoryInfo>;
  today: IsoDate;
  /** Shown in place of the list when it is empty. */
  empty: string;
  /** Path of the full list, relative to the workspace (e.g. 'upcoming'). */
  seeAll?: string;
  onOpen: (task: Task) => void;
}) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={titleId} className="font-semibold">
          {title}
        </h2>
        {seeAll ? (
          <Link
            to={seeAll}
            aria-label={`See all ${title.toLowerCase()}`}
            className="rounded-sm text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
          >
            See all
          </Link>
        ) : null}
      </div>
      <TaskList
        tasks={tasks}
        categories={categories}
        today={today}
        onOpen={onOpen}
        empty={<p className="py-4 text-sm text-text-2">{empty}</p>}
      />
    </section>
  );
}
