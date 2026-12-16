import { useMemo, useState } from 'react';
import { parseISO } from 'date-fns';
import { Link } from 'react-router';
import { CalendarDays, ListTodo, Plus, Sparkles } from 'lucide-react';
import { Button, EmptyState, LoadError, Skeleton } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useCategoryDialogs } from '@/features/categories/categoryDialogsContext';
import { useCategories } from '@/features/categories/useCategories';
import { EditTaskDialog } from '@/features/tasks/EditTaskDialog';
import { NewTaskButton } from '@/features/tasks/NewTaskButton';
import { useTasks, type Task } from '@/features/tasks/useTasks';
import { useToday } from '@/lib/useToday';
import { greeting, longDate } from './greeting';
import { ProgressCard } from './ProgressCard';
import { StatCards } from './StatCards';
import { dashboardStats, recentlyChanged, todayProgress, upcomingPreview } from './stats';
import { TaskCard } from './TaskCard';

/** Greeting, then: first-time card, "No tasks yet", or stats, progress, upcoming and recent. */
export function DashboardPage() {
  const { profile } = useAuth();
  const { workspace } = useWorkspace();
  const [now] = useState(() => new Date());
  // Changes at local midnight, so stats and lists roll over on a page left open.
  const today = useToday();
  const { openCreate } = useCategoryDialogs();
  const categories = useCategories(workspace.id);
  const tasks = useTasks(workspace.id);
  const [editing, setEditing] = useState<Task | null>(null);

  const list = tasks.data;
  const stats = useMemo(() => list && dashboardStats(list, today), [list, today]);
  const progress = useMemo(() => list && todayProgress(list, today), [list, today]);
  const upcoming = useMemo(() => upcomingPreview(list ?? [], today), [list, today]);
  const recent = useMemo(() => recentlyChanged(list ?? []), [list]);
  const categoryMap = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );

  function body() {
    if (categories.isPending || tasks.isPending) return <Skeleton rows={2} />;
    if (tasks.isError) {
      return (
        <LoadError message="We couldn't load your tasks." onRetry={() => void tasks.refetch()} />
      );
    }
    if (stats && progress && tasks.data.length) {
      return (
        <>
          <StatCards stats={stats} />
          <ProgressCard progress={progress} />
          <div className="grid gap-6 lg:grid-cols-2">
            <TaskCard
              title="Upcoming"
              tasks={upcoming}
              categories={categoryMap}
              today={today}
              empty="Nothing coming up."
              seeAll="upcoming"
              onOpen={setEditing}
            />
            <TaskCard
              title="Recently changed"
              tasks={recent}
              categories={categoryMap}
              today={today}
              empty="No changes yet."
              onOpen={setEditing}
            />
          </div>
        </>
      );
    }
    // No tasks, but categories exist.
    if (categories.data?.length) {
      return (
        <EmptyState
          icon={<ListTodo className="size-6" />}
          title="No tasks yet"
          body="Add your first task. Only a title is required."
          action={<NewTaskButton label="Add task" />}
        />
      );
    }
    // A new workspace: no categories and no tasks.
    return (
      <EmptyState
        icon={<Sparkles className="size-6" />}
        title="Start organizing your day"
        body="Create your first category to organize your everyday tasks."
        action={
          <Button icon={<Plus className="size-4" />} onClick={openCreate}>
            Create Category
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="relative">
        {/* Phones have no sidebar: Calendar is reached from Home (§3.2). */}
        <Link
          to="calendar"
          className="absolute top-0 right-0 inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent sm:hidden"
        >
          <CalendarDays aria-hidden className="size-4" />
          Calendar
        </Link>
        <h1 className="pr-28 font-display text-[28px] leading-[1.2] font-semibold sm:pr-0 lg:text-[30px]">
          {greeting(now, profile?.display_name ?? workspace.displayName)}
        </h1>
        <p className="mt-1 text-text-2">{longDate(parseISO(today))}</p>
      </header>
      {body()}
      {/* Mounted only while open, so it starts fresh from the tapped task each time. */}
      {editing ? <EditTaskDialog task={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
