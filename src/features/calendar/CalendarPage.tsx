import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, IconButton, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useCategories } from '@/features/categories/useCategories';
import { EditTaskDialog } from '@/features/tasks/EditTaskDialog';
import { NewTaskButton } from '@/features/tasks/NewTaskButton';
import { dayTasks } from '@/features/tasks/selectors';
import { orderAsBefore, useHeldOrder } from '@/features/tasks/useHeldOrder';
import { useToggleTask } from '@/features/tasks/useTaskMutations';
import { useTasks, type Task } from '@/features/tasks/useTasks';
import { useBreakpoint } from '@/lib/breakpoints';
import type { IsoDate } from '@/lib/dates';
import { useToday } from '@/lib/useToday';
import { addMonthsIso, countByDay, monthLabel, parseDateParam } from './month';
import { DayPanel } from './DayPanel';
import { MonthGrid } from './MonthGrid';

/** Month calendar and the selected day's tasks. The day lives in `?date=` (today when missing or invalid). */
export function CalendarPage() {
  const { workspace } = useWorkspace();
  const tasks = useTasks(workspace.id);
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const selected = parseDateParam(params.get('date')) ?? today;

  const toggleTask = useToggleTask(workspace.id);
  const { data: categories = [] } = useCategories(workspace.id);
  const isMobile = useBreakpoint() === 'mobile';
  const [editing, setEditing] = useState<Task | null>(null);
  const { held, hold } = useHeldOrder();

  const counts = useMemo(() => countByDay(tasks.data ?? []), [tasks.data]);
  // Same order as Today. Just-toggled rows keep their place for a moment (see useHeldOrder).
  const dayRows = useMemo(
    () => orderAsBefore(tasks.data ?? [], held, (list) => dayTasks(list, selected)),
    [tasks.data, held, selected],
  );
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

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
          // Side by side on desktop; the day below the month elsewhere.
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="rounded-lg border border-border bg-surface p-2 lg:p-3">
              <MonthGrid
                month={selected}
                selected={selected}
                today={today}
                counts={counts}
                onSelect={select}
              />
            </div>
            <DayPanel
              date={selected}
              today={today}
              tasks={dayRows}
              categories={categoryMap}
              onOpen={setEditing}
              onToggle={(task) => {
                if (toggleTask.isPending) return;
                hold(task);
                toggleTask.mutate(task);
              }}
            />
          </div>
        )}
      </section>

      {isMobile ? <NewTaskButton fab defaults={{ dueDate: selected }} /> : null}

      {/* Mounted only while open, so it starts fresh from the tapped task each time. */}
      {editing ? <EditTaskDialog task={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
