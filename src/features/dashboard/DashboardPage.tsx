import { useMemo, useState } from 'react';
import { ListTodo, Plus, Sparkles } from 'lucide-react';
import { Button, EmptyState, LoadError, Skeleton } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useCategoryDialogs } from '@/features/categories/categoryDialogsContext';
import { useCategories } from '@/features/categories/useCategories';
import { NewTaskButton } from '@/features/tasks/NewTaskButton';
import { useTasks } from '@/features/tasks/useTasks';
import { todayLocal } from '@/lib/dates';
import { greeting, longDate } from './greeting';
import { ProgressCard } from './ProgressCard';
import { StatCards } from './StatCards';
import { dashboardStats, todayProgress } from './stats';

/** Greeting, then: first-time card, "No tasks yet", or the stats and today's progress. */
export function DashboardPage() {
  const { profile } = useAuth();
  const { workspace } = useWorkspace();
  const [now] = useState(() => new Date());
  const today = todayLocal(now);
  const { openCreate } = useCategoryDialogs();
  const categories = useCategories(workspace.id);
  const tasks = useTasks(workspace.id);

  const list = tasks.data;
  const stats = useMemo(() => list && dashboardStats(list, today), [list, today]);
  const progress = useMemo(() => list && todayProgress(list, today), [list, today]);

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
      <header>
        <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
          {greeting(now, profile?.display_name ?? workspace.displayName)}
        </h1>
        <p className="mt-1 text-text-2">{longDate(now)}</p>
      </header>
      {body()}
    </div>
  );
}
