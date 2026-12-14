import {
  dayTasks,
  isOpen,
  overdueTasks,
  upcomingTasks,
  type ViewTask,
} from '@/features/tasks/selectors';
import type { IsoDate } from '@/lib/dates';

/** How many tasks the Dashboard's Upcoming and Recently changed cards show. */
export const DASHBOARD_LIST_SIZE = 4;

export interface DashboardStats {
  /** Open tasks due today. */
  dueToday: number;
  /** Completed tasks, all time. */
  completed: number;
  /** All open tasks, with or without a due date. */
  pending: number;
  /** Open tasks due before today. */
  overdue: number;
}

/** Dashboard's stat cards. */
export function dashboardStats(tasks: readonly ViewTask[], today: IsoDate): DashboardStats {
  const open = tasks.filter(isOpen);
  return {
    dueToday: open.filter((t) => t.due_date === today).length,
    completed: tasks.length - open.length,
    pending: open.length,
    overdue: overdueTasks(tasks, today).length,
  };
}

export interface TodayProgress {
  done: number;
  total: number;
  /** 0–100, rounded. 0 when nothing is due today. */
  percent: number;
}

/** Completed ÷ all tasks due today. `total` 0 means "Nothing due today". */
export function todayProgress(tasks: readonly ViewTask[], today: IsoDate): TodayProgress {
  const due = dayTasks(tasks, today);
  const done = due.filter((t) => !isOpen(t)).length;
  return {
    done,
    total: due.length,
    percent: due.length ? Math.round((done / due.length) * 100) : 0,
  };
}

/** The next few open tasks after today, soonest first. */
export function upcomingPreview<T extends ViewTask>(tasks: readonly T[], today: IsoDate): T[] {
  return upcomingTasks(tasks, today).slice(0, DASHBOARD_LIST_SIZE);
}

/** The few tasks changed most recently, by anyone. */
export function recentlyChanged<T extends ViewTask>(tasks: readonly T[]): T[] {
  return [...tasks]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, DASHBOARD_LIST_SIZE);
}
