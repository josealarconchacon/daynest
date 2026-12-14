import { describe, expect, it } from 'vitest';
import type { ViewTask } from '@/features/tasks/selectors';
import { dashboardStats, recentlyChanged, todayProgress, upcomingPreview } from './stats';

const TODAY = '2026-12-05';
const TOMORROW = '2026-12-06';

let seq = 0;
function task(id: string, patch: Partial<ViewTask> = {}): ViewTask {
  seq += 1;
  return {
    id,
    category_id: null,
    due_date: null,
    due_time: null,
    priority: 'medium',
    status: 'pending',
    completed_at: null,
    created_at: `2026-12-01T10:00:${String(seq).padStart(2, '0')}Z`,
    updated_at: '2026-12-01T10:00:00Z',
    ...patch,
  };
}
const done = { status: 'completed' as const, completed_at: '2026-12-05T09:00:00Z' };
const ids = (tasks: ViewTask[]) => tasks.map((t) => t.id);

const tasks = [
  task('todayOpen', { due_date: TODAY }),
  task('todayDone', { due_date: TODAY, ...done }),
  task('todayInProgress', { due_date: TODAY, status: 'in_progress' }),
  task('yesterdayOpen', { due_date: '2026-12-04' }),
  task('yesterdayDone', { due_date: '2026-12-04', ...done }),
  task('tomorrowOpen', { due_date: TOMORROW }),
  task('noDate'),
];

describe('dashboardStats', () => {
  it('counts due today, completed, pending and overdue', () => {
    expect(dashboardStats(tasks, TODAY)).toEqual({
      dueToday: 2, // open only; in progress counts as open
      completed: 2, // all time, any due date
      pending: 5, // every open task, with or without a date
      overdue: 1, // open and due before today
    });
  });

  it('is all zeros with no tasks', () => {
    expect(dashboardStats([], TODAY)).toEqual({
      dueToday: 0,
      completed: 0,
      pending: 0,
      overdue: 0,
    });
  });

  it('moves today’s open tasks to overdue at midnight', () => {
    // Same tasks, the next day: yesterday's "today" tasks are now late.
    expect(dashboardStats(tasks, TOMORROW)).toMatchObject({ dueToday: 1, overdue: 3 });
  });
});

describe('todayProgress', () => {
  it('is completed ÷ all tasks due today', () => {
    expect(todayProgress(tasks, TODAY)).toEqual({ done: 1, total: 3, percent: 33 });
  });

  it('is 100% when everything due today is done', () => {
    const all = [task('a', { due_date: TODAY, ...done }), task('b', { due_date: TODAY, ...done })];
    expect(todayProgress(all, TODAY)).toEqual({ done: 2, total: 2, percent: 100 });
  });

  it('has total 0 when nothing is due today (shows "Nothing due today")', () => {
    expect(todayProgress([task('noDate')], TODAY)).toEqual({ done: 0, total: 0, percent: 0 });
  });

  it('starts over at midnight with the new day’s tasks', () => {
    expect(todayProgress(tasks, TOMORROW)).toEqual({ done: 0, total: 1, percent: 0 });
  });
});

describe('upcomingPreview', () => {
  it('is the first 4 open tasks after today, soonest first', () => {
    const list = [
      task('in5', { due_date: '2026-12-10' }),
      task('in1', { due_date: TOMORROW }),
      task('in3', { due_date: '2026-12-08' }),
      task('in2done', { due_date: '2026-12-07', ...done }),
      task('in2', { due_date: '2026-12-07' }),
      task('in4', { due_date: '2026-12-09' }),
      task('today', { due_date: TODAY }),
    ];
    expect(ids(upcomingPreview(list, TODAY))).toEqual(['in1', 'in2', 'in3', 'in4']);
  });
});

describe('recentlyChanged', () => {
  it('is the 4 most recently updated tasks, open or completed', () => {
    const at = (n: number) => `2026-12-05T10:0${n}:00Z`;
    const list = [
      task('t1', { updated_at: at(1) }),
      task('t5', { updated_at: at(5), ...done }),
      task('t3', { updated_at: at(3) }),
      task('t2', { updated_at: at(2) }),
      task('t4', { updated_at: at(4) }),
    ];
    expect(ids(recentlyChanged(list))).toEqual(['t5', 't4', 't3', 't2']);
  });

  it('does not reorder the list it was given', () => {
    const list = [task('old'), task('new', { updated_at: '2026-12-05T10:00:00Z' })];
    recentlyChanged(list);
    expect(ids(list)).toEqual(['old', 'new']);
  });
});
