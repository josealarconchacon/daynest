import { describe, expect, it } from 'vitest';
import type { ViewTask } from '@/features/tasks/selectors';
import {
  addMonthsIso,
  countByDay,
  monthGrid,
  monthLabel,
  parseDateParam,
  weekdayNames,
} from './month';

describe('monthGrid', () => {
  it('is whole Sunday-to-Saturday weeks around the month', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const weeks = monthGrid('2026-12-15');
    expect(weeks).toHaveLength(5);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0]?.[0]).toEqual({ date: '2026-11-29', inMonth: false });
    expect(weeks[0]?.[2]).toEqual({ date: '2026-12-01', inMonth: true });
    expect(weeks[4]?.[4]).toEqual({ date: '2026-12-31', inMonth: true });
    expect(weeks[4]?.[6]).toEqual({ date: '2027-01-02', inMonth: false });
  });

  it('has 6 rows when the month spills over', () => {
    // August 2026: starts Saturday, 31 days.
    const weeks = monthGrid('2026-08-01');
    expect(weeks).toHaveLength(6);
    expect(weeks[0]?.[6]).toEqual({ date: '2026-08-01', inMonth: true });
  });

  it('has 4 rows for a February that fits exactly', () => {
    // February 2026: starts Sunday, 28 days.
    const weeks = monthGrid('2026-02-10');
    expect(weeks).toHaveLength(4);
    expect(weeks.flat().every((d) => d.inMonth)).toBe(true);
  });

  it('works for any day in the month', () => {
    expect(monthGrid('2026-12-01')).toEqual(monthGrid('2026-12-31'));
  });
});

describe('weekdayNames', () => {
  it('starts on Sunday', () => {
    const names = weekdayNames();
    expect(names.map((n) => n.short)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(names[0]?.long).toBe('Sunday');
  });
});

describe('addMonthsIso', () => {
  it('moves forward and back across years', () => {
    expect(addMonthsIso('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonthsIso('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('keeps to the last day when the day is missing', () => {
    expect(addMonthsIso('2026-01-31', 1)).toBe('2026-02-28');
  });
});

describe('monthLabel', () => {
  it('is the month name and year', () => {
    expect(monthLabel('2026-12-15')).toBe('December 2026');
  });
});

describe('parseDateParam', () => {
  it('accepts a real date', () => {
    expect(parseDateParam('2026-12-15')).toBe('2026-12-15');
    expect(parseDateParam('2028-02-29')).toBe('2028-02-29'); // leap year
  });

  it.each([null, '', 'today', '2026-12', '2026-13-01', '2026-02-30', '2026-2-3', ' 2026-12-15'])(
    'rejects %j',
    (value) => {
      expect(parseDateParam(value)).toBeNull();
    },
  );
});

describe('countByDay', () => {
  const task = (due_date: string | null, done = false) =>
    ({
      due_date,
      status: done ? 'completed' : 'pending',
    }) as ViewTask;

  it('counts open and completed tasks per due date, skipping undated ones', () => {
    const counts = countByDay([
      task('2026-12-15'),
      task('2026-12-15'),
      task('2026-12-15', true),
      task('2026-12-16', true),
      task(null),
    ]);
    expect(Object.fromEntries(counts)).toEqual({
      '2026-12-15': { open: 2, done: 1 },
      '2026-12-16': { open: 0, done: 1 },
    });
  });
});
