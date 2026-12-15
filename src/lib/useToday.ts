import { useEffect, useState } from 'react';
import { todayLocal, type IsoDate } from './dates';

/** Milliseconds from `now` to the next local midnight (DST-safe: built from calendar parts). */
export function msUntilMidnight(now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return midnight.getTime() - now.getTime();
}

/** The viewer's local date. Changes at local midnight, so a page left open rolls over. */
export function useToday(): IsoDate {
  const [today, setToday] = useState(() => todayLocal());

  useEffect(() => {
    const check = () => setToday(todayLocal());
    // 1 s after midnight, so the clock has surely passed it.
    const id = setTimeout(check, msUntilMidnight(new Date()) + 1000);
    // Timers can run late while a device sleeps; check again when the tab is shown.
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [today]); // re-arm for the next midnight after each change

  return today;
}
