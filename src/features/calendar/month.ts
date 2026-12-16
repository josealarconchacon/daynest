import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  parse,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { isOpen, type ViewTask } from '@/features/tasks/selectors';
import type { IsoDate } from '@/lib/dates';

/** Weeks start on Sunday (§12 D17). */
const WEEK = { weekStartsOn: 0 } as const;
const iso = (d: Date): IsoDate => format(d, 'yyyy-MM-dd');

export interface GridDay {
  date: IsoDate;
  /** False for the days of the previous and next month that fill the first and last week. */
  inMonth: boolean;
}

/** The month containing `date` as full weeks, Sunday to Saturday: 4 to 6 rows of 7 days. */
export function monthGrid(date: IsoDate): GridDay[][] {
  const day = parseISO(date);
  const month = format(day, 'yyyy-MM');
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(day), WEEK),
    end: endOfWeek(endOfMonth(day), WEEK),
  });

  const weeks: GridDay[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(
      days.slice(i, i + 7).map((d) => ({ date: iso(d), inMonth: format(d, 'yyyy-MM') === month })),
    );
  }
  return weeks;
}

/** Column headings, Sunday first: [{ short: 'Sun', long: 'Sunday' }, …]. */
export function weekdayNames(): { short: string; long: string }[] {
  const days = eachDayOfInterval({
    start: startOfWeek(new Date(2026, 0, 1), WEEK),
    end: endOfWeek(new Date(2026, 0, 1), WEEK),
  });
  return days.map((d) => ({ short: format(d, 'EEE'), long: format(d, 'EEEE') }));
}

/** Moves by whole months. A day that doesn't exist there goes to the month's last day (Jan 31 → Feb 28). */
export function addMonthsIso(date: IsoDate, months: number): IsoDate {
  return iso(addMonths(parseISO(date), months));
}

/** 'December 2026'. */
export const monthLabel = (date: IsoDate) => format(parseISO(date), 'MMMM yyyy');

/** Reads `?date=`. Anything that isn't a real 'YYYY-MM-DD' date (an old or edited link) is null. */
export function parseDateParam(value: string | null): IsoDate | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = parse(value, 'yyyy-MM-dd', new Date());
  // Must round-trip: rejects days that don't exist, like 2026-02-30.
  return isValid(d) && iso(d) === value ? value : null;
}

export interface DayCount {
  open: number;
  done: number;
}

/** How many open and completed tasks are due each day, for the dots on the grid. */
export function countByDay(tasks: readonly ViewTask[]): Map<IsoDate, DayCount> {
  const counts = new Map<IsoDate, DayCount>();
  for (const t of tasks) {
    if (!t.due_date) continue;
    const c = counts.get(t.due_date) ?? { open: 0, done: 0 };
    if (isOpen(t)) c.open += 1;
    else c.done += 1;
    counts.set(t.due_date, c);
  }
  return counts;
}
