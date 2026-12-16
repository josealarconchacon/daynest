import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, IconButton, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useTasks } from '@/features/tasks/useTasks';
import type { IsoDate } from '@/lib/dates';
import { useToday } from '@/lib/useToday';
import { addMonthsIso, countByDay, monthLabel, parseDateParam } from './month';
import { MonthGrid } from './MonthGrid';

/** Month calendar. The selected day lives in `?date=` (today when missing or invalid). */
export function CalendarPage() {
  const { workspace } = useWorkspace();
  const tasks = useTasks(workspace.id);
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const selected = parseDateParam(params.get('date')) ?? today;

  const counts = useMemo(() => countByDay(tasks.data ?? []), [tasks.data]);

  function select(date: IsoDate) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('date', date);
        return next;
      },
      { replace: true },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
        Calendar
      </h1>

      <section aria-labelledby="calendar-month" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="calendar-month" aria-live="polite" className="text-lg font-semibold">
            {monthLabel(selected)}
          </h2>
          <div className="flex items-center gap-1">
            <IconButton
              aria-label="Previous month"
              onClick={() => select(addMonthsIso(selected, -1))}
            >
              <ChevronLeft aria-hidden className="size-5" />
            </IconButton>
            <Button variant="secondary" size="sm" onClick={() => select(today)}>
              Today
            </Button>
            <IconButton aria-label="Next month" onClick={() => select(addMonthsIso(selected, 1))}>
              <ChevronRight aria-hidden className="size-5" />
            </IconButton>
          </div>
        </div>

        {tasks.isPending ? (
          <Skeleton rows={5} />
        ) : tasks.isError ? (
          <LoadError message="We couldn't load your tasks." onRetry={() => void tasks.refetch()} />
        ) : (
          <div className="rounded-lg border border-border bg-surface p-2 lg:p-3">
            <MonthGrid
              month={selected}
              selected={selected}
              today={today}
              counts={counts}
              onSelect={select}
            />
          </div>
        )}
      </section>
    </div>
  );
}
