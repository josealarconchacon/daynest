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

/** Open tasks due before today. Due today is never overdue, even after its time*/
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

export type Priority = ViewTask['priority'];
const PRIORITIES: readonly Priority[] = ['high', 'medium', 'low'];

/** User-picked sorts. No sort = the view's own order. Open tasks always stay first. */
export const TASK_SORTS = ['due', 'priority', 'newest'] as const;
export type TaskSort = (typeof TASK_SORTS)[number];

const SORTS: Record<TaskSort, Compare<ViewTask>> = {
  due: chain(openFirst, byDueDate, byDueTime, byPriority, byCreated),
  priority: chain(openFirst, byPriority, byDueDate, byDueTime, byCreated),
  newest: chain(openFirst, (a, b) => b.created_at.localeCompare(a.created_at)),
};

/** Tasks whose title or description contains `query`, ignoring case. A blank query keeps all. */
export function searchTasks<T extends { title: string; description: string }>(
  tasks: readonly T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...tasks];
  return tasks.filter(
    (t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q),
  );
}

/** Narrows to one priority (null keeps all), then re-sorts if a sort is picked. */
export function refineTasks<T extends ViewTask>(
  tasks: readonly T[],
  { priority, sort }: { priority: Priority | null; sort: TaskSort | null },
): T[] {
  const kept = priority ? tasks.filter((t) => t.priority === priority) : [...tasks];
  return sort ? kept.sort(SORTS[sort]) : kept;
}

/** Reads `?priority=` and `?sort=`. Unknown values (an old or edited link) count as unset. */
export function parseTaskFilters(params: URLSearchParams): {
  priority: Priority | null;
  sort: TaskSort | null;
} {
  const priority = params.get('priority');
  const sort = params.get('sort');
  return {
    priority: PRIORITIES.find((p) => p === priority) ?? null,
    sort: TASK_SORTS.find((s) => s === sort) ?? null,
  };
}
