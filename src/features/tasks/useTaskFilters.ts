import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { parseTaskFilters, type Priority, type TaskSort } from './selectors';

export function useTaskFilters() {
  const [params, setParams] = useSearchParams();

  const update = useCallback(
    (key: 'priority' | 'sort', value: string | null) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        // Replace, not push: Back leaves the page instead of undoing each filter tap.
        { replace: true },
      ),
    [setParams],
  );

  return {
    ...parseTaskFilters(params),
    setPriority: useCallback((p: Priority | null) => update('priority', p), [update]),
    setSort: useCallback((s: TaskSort | null) => update('sort', s), [update]),
  };
}
