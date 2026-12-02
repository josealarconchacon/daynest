import { format } from 'date-fns';

/** Uses the viewer's local time (§3.5: "today" is local, not UTC). */
export function greeting(now: Date, name: string): string {
  const h = now.getHours();
  const part = h < 5 ? 'evening' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
  const first = name.trim().split(/\s+/)[0];
  return first ? `Good ${part}, ${first}` : `Good ${part}`;
}

export const longDate = (now: Date) => format(now, 'EEEE, MMMM d');
