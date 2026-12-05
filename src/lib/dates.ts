import { addDays, format, parse, parseISO } from 'date-fns';

/** A calendar date as stored in the database: 'YYYY-MM-DD', no timezone (D8). */
export type IsoDate = string;

/** The viewer's local date, e.g. '2026-12-05'. */
export function todayLocal(now: Date = new Date()): IsoDate {
  return format(now, 'yyyy-MM-dd');
}

/** Moves a date by `days` (negative goes back). */
export function addDaysIso(date: IsoDate, days: number): IsoDate {
  return format(addDays(parseISO(date), days), 'yyyy-MM-dd');
}

/** '15:30:00' or '15:30' → '3:30 PM'. */
export function formatTime(time: string): string {
  return format(parse(time.slice(0, 5), 'HH:mm', new Date(2000, 0, 1)), 'h:mm a');
}

/** 'Today', 'Tomorrow', 'Yesterday', 'Mon, Dec 8', or 'Dec 8, 2027' in another year. */
export function formatDay(date: IsoDate, today: IsoDate): string {
  if (date === today) return 'Today';
  if (date === addDaysIso(today, 1)) return 'Tomorrow';
  if (date === addDaysIso(today, -1)) return 'Yesterday';
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return format(parseISO(date), sameYear ? 'EEE, MMM d' : 'MMM d, yyyy');
}

/** Due label for a task row, e.g. 'Today · 3:30 PM'. Null when there is no due date. */
export function formatDue(
  date: IsoDate | null,
  time: string | null,
  today: IsoDate,
): string | null {
  if (!date) return null;
  const day = formatDay(date, today);
  return time ? `${day} · ${formatTime(time)}` : day;
}
