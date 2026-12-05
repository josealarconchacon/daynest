import { useCallback, useEffect, useRef, useState } from 'react';
import type { ViewTask } from './selectors';

export const HOLD_MS = 600;

/** The fields that decide where a row sorts, as they were before the tap. */
type Before = Pick<ViewTask, 'status' | 'completed_at'>;

export function orderAsBefore<T extends ViewTask>(
  tasks: readonly T[],
  held: ReadonlyMap<string, Before>,
  select: (tasks: readonly T[]) => T[],
): T[] {
  if (held.size === 0) return select(tasks);
  const real = new Map(tasks.map((t) => [t.id, t]));
  const asBefore = tasks.map((t) => {
    const before = held.get(t.id);
    return before ? { ...t, ...before } : t;
  });
  return select(asBefore).flatMap((t) => real.get(t.id) ?? []);
}

/** Holds toggled rows in place for HOLD_MS. Call `hold(task)` before saving the toggle. */
export function useHeldOrder() {
  const [held, setHeld] = useState<ReadonlyMap<string, Before>>(() => new Map());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // Stop pending timers when the page goes away.
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const hold = useCallback((task: ViewTask) => {
    const pending = timers.current;
    clearTimeout(pending.get(task.id));
    // Keep the first "before": tapping again within the hold doesn't move the row.
    setHeld((prev) =>
      prev.has(task.id)
        ? prev
        : new Map(prev).set(task.id, { status: task.status, completed_at: task.completed_at }),
    );
    pending.set(
      task.id,
      setTimeout(() => {
        pending.delete(task.id);
        setHeld((prev) => {
          const next = new Map(prev);
          next.delete(task.id);
          return next;
        });
      }, HOLD_MS),
    );
  }, []);

  return { held, hold };
}
