import { describe, expect, it } from 'vitest';
import {
  allTasks,
  categoryTasks,
  completedTasks,
  dayTasks,
  overdueTasks,
  parseTaskFilters,
  refineTasks,
  searchTasks,
  upcomingTasks,
  type ViewTask,
} from './selectors';

const TODAY = '2026-12-05';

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
    // Increasing creation times, so ties are deterministic.
    created_at: `2026-12-01T10:00:${String(seq).padStart(2, '0')}Z`,
    updated_at: '2026-12-01T10:00:00Z',
    ...patch,
  };
}
const done = (completedAt: string) => ({ status: 'completed' as const, completed_at: completedAt });
const ids = (tasks: ViewTask[]) => tasks.map((t) => t.id);

// One task for each case the view rules care about.
const yesterday = task('yesterday', { due_date: '2026-12-04' });
const lastWeekDone = task('lastWeekDone', {
  due_date: '2026-11-28',
  ...done('2026-11-28T09:00:00Z'),
});
const todayOpen = task('todayOpen', { due_date: TODAY });
const todayDone = task('todayDone', { due_date: TODAY, ...done('2026-12-05T08:00:00Z') });
const todayPastTime = task('todayPastTime', { due_date: TODAY, due_time: '06:00:00' });
const tomorrow = task('tomorrow', { due_date: '2026-12-06' });
const tomorrowDone = task('tomorrowDone', {
  due_date: '2026-12-06',
  ...done('2026-12-04T09:00:00Z'),
});
const noDate = task('noDate');
const ALL = [
  yesterday,
  lastWeekDone,
  todayOpen,
  todayDone,
  todayPastTime,
  tomorrow,
  tomorrowDone,
  noDate,
];

describe('view filters (§3.5)', () => {
  it('Today: due today, open and completed', () => {
    expect(ids(dayTasks(ALL, TODAY)).sort()).toEqual(['todayDone', 'todayOpen', 'todayPastTime']);
  });

  it('Upcoming: due after today and not completed', () => {
    expect(ids(upcomingTasks(ALL, TODAY))).toEqual(['tomorrow']);
  });

  it('Overdue: due before today and not completed', () => {
    expect(ids(overdueTasks(ALL, TODAY))).toEqual(['yesterday']);
  });

  it('a task due today is not overdue even after its time (D9)', () => {
    expect(ids(overdueTasks(ALL, TODAY))).not.toContain('todayPastTime');
  });

  it('Completed: every completed task, whatever its date', () => {
    expect(ids(completedTasks(ALL)).sort()).toEqual(['lastWeekDone', 'todayDone', 'tomorrowDone']);
  });

  it('All tasks: everything, including no due date', () => {
    expect(allTasks(ALL)).toHaveLength(ALL.length);
    expect(ids(allTasks(ALL))).toContain('noDate');
  });

  it('Category: only that category', () => {
    const tasks = [
      task('home', { category_id: 'c1' }),
      task('work', { category_id: 'c2' }),
      noDate,
    ];
    expect(ids(categoryTasks(tasks, 'c1'))).toEqual(['home']);
  });

  it('the same task appears in Today, Upcoming, Overdue or none, by its date', () => {
    const where = (t: ViewTask) => ({
      today: dayTasks([t], TODAY).length,
      upcoming: upcomingTasks([t], TODAY).length,
      overdue: overdueTasks([t], TODAY).length,
    });
    expect(where(todayOpen)).toEqual({ today: 1, upcoming: 0, overdue: 0 });
    expect(where(tomorrow)).toEqual({ today: 0, upcoming: 1, overdue: 0 });
    expect(where(yesterday)).toEqual({ today: 0, upcoming: 0, overdue: 1 });
    expect(where(noDate)).toEqual({ today: 0, upcoming: 0, overdue: 0 });
  });
});

describe('view sorting (§3.5)', () => {
  it('Today: open first, then due time (no time last), then priority high → low', () => {
    const tasks = [
      task('done9am', { due_date: TODAY, due_time: '09:00:00', ...done('2026-12-05T09:00:00Z') }),
      task('noTimeHigh', { due_date: TODAY, priority: 'high' }),
      task('3pm', { due_date: TODAY, due_time: '15:00:00' }),
      task('9amLow', { due_date: TODAY, due_time: '09:00:00', priority: 'low' }),
      task('9amHigh', { due_date: TODAY, due_time: '09:00:00', priority: 'high' }),
      task('noTimeLow', { due_date: TODAY, priority: 'low' }),
    ];
    expect(ids(dayTasks(tasks, TODAY))).toEqual([
      '9amHigh',
      '9amLow',
      '3pm',
      'noTimeHigh',
      'noTimeLow',
      'done9am',
    ]);
  });

  it('Upcoming: due date and time ascending, then priority', () => {
    const tasks = [
      task('dec7', { due_date: '2026-12-07' }),
      task('dec6NoTime', { due_date: '2026-12-06' }),
      task('dec6At8', { due_date: '2026-12-06', due_time: '08:00:00' }),
      task('dec7High', { due_date: '2026-12-07', priority: 'high' }),
    ];
    expect(ids(upcomingTasks(tasks, TODAY))).toEqual(['dec6At8', 'dec6NoTime', 'dec7High', 'dec7']);
  });

  it('Overdue: oldest first', () => {
    const tasks = [
      task('dec4', { due_date: '2026-12-04' }),
      task('nov30', { due_date: '2026-11-30' }),
    ];
    expect(ids(overdueTasks(tasks, TODAY))).toEqual(['nov30', 'dec4']);
  });

  it('Completed: most recently completed first', () => {
    expect(ids(completedTasks(ALL))).toEqual(['todayDone', 'tomorrowDone', 'lastWeekDone']);
  });

  it('All tasks: open first, then due date (no date last), then priority', () => {
    const tasks = [
      task('doneEarly', { due_date: '2026-11-01', ...done('2026-11-01T09:00:00Z') }),
      task('noDateHigh', { priority: 'high' }),
      task('dec9', { due_date: '2026-12-09' }),
      task('dec2Low', { due_date: '2026-12-02', priority: 'low' }),
      task('dec2High', { due_date: '2026-12-02', priority: 'high' }),
    ];
    expect(ids(allTasks(tasks))).toEqual([
      'dec2High',
      'dec2Low',
      'dec9',
      'noDateHigh',
      'doneEarly',
    ]);
  });

  it('ties keep creation order, so lists never jump around', () => {
    const tasks = [task('first', { due_date: TODAY }), task('second', { due_date: TODAY })];
    expect(ids(dayTasks([...tasks].reverse(), TODAY))).toEqual(['first', 'second']);
  });

  it('does not reorder the input array', () => {
    const input = [tomorrow, todayOpen];
    allTasks(input);
    expect(input).toEqual([tomorrow, todayOpen]);
  });
});

describe('search, filter, sort (§8.3.6)', () => {
  const ids = (list: readonly { id: string }[]) => list.map((t) => t.id);

  describe('searchTasks', () => {
    const tasks = [
      { id: 'a', title: 'Buy MILK', description: '' },
      { id: 'b', title: 'Dentist', description: 'bring the milk voucher' },
      { id: 'c', title: 'Laundry', description: '' },
    ];

    it('matches title or description, ignoring case', () => {
      expect(ids(searchTasks(tasks, 'Milk'))).toEqual(['a', 'b']);
    });

    it('ignores surrounding spaces', () => {
      expect(ids(searchTasks(tasks, '  laundry '))).toEqual(['c']);
    });

    it('a blank query keeps everything', () => {
      expect(ids(searchTasks(tasks, '   '))).toEqual(['a', 'b', 'c']);
    });
  });

  describe('refineTasks', () => {
    const list = () => [
      task('low-soon', { priority: 'low', due_date: '2026-12-06' }),
      task('high-late', { priority: 'high', due_date: '2026-12-20' }),
      task('high-done', { priority: 'high', status: 'completed', due_date: '2026-12-01' }),
      task('med-none', { priority: 'medium' }),
    ];

    it('nothing picked: same tasks, same order', () => {
      expect(ids(refineTasks(list(), { priority: null, sort: null }))).toEqual(ids(list()));
    });

    it('keeps one priority', () => {
      expect(ids(refineTasks(list(), { priority: 'high', sort: null }))).toEqual([
        'high-late',
        'high-done',
      ]);
    });

    it('sort by due date: soonest first, no date last, completed at the end', () => {
      expect(ids(refineTasks(list(), { priority: null, sort: 'due' }))).toEqual([
        'low-soon',
        'high-late',
        'med-none',
        'high-done',
      ]);
    });

    it('sort by priority: high first, completed at the end', () => {
      expect(ids(refineTasks(list(), { priority: null, sort: 'priority' }))).toEqual([
        'high-late',
        'med-none',
        'low-soon',
        'high-done',
      ]);
    });

    it('sort by newest: last created first, completed at the end', () => {
      expect(ids(refineTasks(list(), { priority: null, sort: 'newest' }))).toEqual([
        'med-none',
        'high-late',
        'low-soon',
        'high-done',
      ]);
    });

    it('does not reorder the input array', () => {
      const input = list();
      refineTasks(input, { priority: null, sort: 'priority' });
      expect(ids(input)).toEqual(ids(list()));
    });
  });

  describe('parseTaskFilters', () => {
    it('reads priority and sort from the URL', () => {
      expect(parseTaskFilters(new URLSearchParams('priority=high&sort=newest'))).toEqual({
        priority: 'high',
        sort: 'newest',
      });
    });

    it('treats missing or unknown values as unset', () => {
      expect(parseTaskFilters(new URLSearchParams('priority=urgent'))).toEqual({
        priority: null,
        sort: null,
      });
    });
  });
});
