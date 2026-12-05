import type { Tables } from '@/lib/database.types';
import type { IsoDate } from '@/lib/dates';

/** The task fields the view rules need. */
export type ViewTask = Pick<
  Tables<'tasks'>,
  | 'id'
  | 'category_id'
  | 'due_date'
  | 'due_time'
  | 'priority'
  | 'status'
  | 'completed_at'
  | 'created_at'
  | 'updated_at'
>;

type Compare<T> = (a: T, b: T) => number;

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

export const isOpen = (t: ViewTask) => t.status !== 'completed';

// ── Comparators (each returns <0, 0 or >0, like Array.sort expects) ──

const openFirst: Compare<ViewTask> = (a, b) => Number(!isOpen(a)) - Number(!isOpen(b));
const byPriority: Compare<ViewTask> = (a, b) =>
  PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
const byCreated: Compare<ViewTask> = (a, b) => a.created_at.localeCompare(b.created_at);

/** Earlier first; missing values go last. */
function nullsLast(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a.localeCompare(b);
}

/** Later first; missing values go last. */
function newestFirst(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b.localeCompare(a);
}

const byDueDate: Compare<ViewTask> = (a, b) => nullsLast(a.due_date, b.due_date);
const byDueTime: Compare<ViewTask> = (a, b) => nullsLast(a.due_time, b.due_time);

/** Tries each comparator in order until one decides. */
function chain<T>(...comparators: Compare<T>[]): Compare<T> {
  return (a, b) => {
    for (const compare of comparators) {
      const result = compare(a, b);
      if (result !== 0) return result;
    }
    return 0;
  };
}

function view<T extends ViewTask>(
  tasks: readonly T[],
  keep: (t: T) => boolean,
  compare: Compare<ViewTask>,
) {
  return tasks.filter(keep).sort(compare);
}

// ── Views (§3.5) ──

/** Sort for Today and a calendar day: open first, then by time (none last), then priority. */
const daySort = chain(openFirst, byDueTime, byPriority, byCreated);
/** Sort for All tasks and a category: open first, then due date (none last), then priority. */
const allSort = chain(openFirst, byDueDate, byDueTime, byPriority, byCreated);

/** Tasks due on `date`, open and completed. Used by Today and the calendar. */
export function dayTasks<T extends ViewTask>(tasks: readonly T[], date: IsoDate): T[] {
  return view(tasks, (t) => t.due_date === date, daySort);
}

/** Open tasks due after today. */
export function upcomingTasks<T extends ViewTask>(tasks: readonly T[], today: IsoDate): T[] {
  return view(
    tasks,
    (t) => isOpen(t) && t.due_date !== null && t.due_date > today,
    chain(byDueDate, byDueTime, byPriority, byCreated),
  );
}

/** Open tasks due before today. Due today is never overdue, even after its time (D9). */
export function overdueTasks<T extends ViewTask>(tasks: readonly T[], today: IsoDate): T[] {
  return view(
    tasks,
    (t) => isOpen(t) && t.due_date !== null && t.due_date < today,
    chain(byDueDate, byDueTime, byPriority, byCreated),
  );
}

/** Completed tasks, most recently completed first. */
export function completedTasks<T extends ViewTask>(tasks: readonly T[]): T[] {
  return view(
    tasks,
    (t) => !isOpen(t),
    (a, b) => newestFirst(a.completed_at, b.completed_at),
  );
}

/** Every task, including those with no due date. */
export function allTasks<T extends ViewTask>(tasks: readonly T[]): T[] {
  return view(tasks, () => true, allSort);
}

/** Tasks in one category. */
export function categoryTasks<T extends ViewTask>(tasks: readonly T[], categoryId: string): T[] {
  return view(tasks, (t) => t.category_id === categoryId, allSort);
}
