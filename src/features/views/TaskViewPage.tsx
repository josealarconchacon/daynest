import { useMemo, useState, type ReactNode } from 'react';
import { CalendarClock, CircleCheck, ListTodo, PartyPopper, Sun } from 'lucide-react';
import { EmptyState } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useCategories } from '@/features/categories/useCategories';
import { EditTaskDialog } from '@/features/tasks/EditTaskDialog';
import { NewTaskButton } from '@/features/tasks/NewTaskButton';
import { QuickAdd } from '@/features/tasks/QuickAdd';
import {
  allTasks,
  completedTasks,
  dayTasks,
  overdueTasks,
  upcomingTasks,
} from '@/features/tasks/selectors';
import { TaskList } from '@/features/tasks/TaskList';
import { orderAsBefore, useHeldOrder } from '@/features/tasks/useHeldOrder';
import { useQuickAdd } from '@/features/tasks/useQuickAdd';
import { useTasks, type Task } from '@/features/tasks/useTasks';
import { useToggleTask } from '@/features/tasks/useTaskMutations';
import { useBreakpoint } from '@/lib/breakpoints';
import { addDaysIso, todayLocal, type IsoDate } from '@/lib/dates';

interface ViewConfig {
  title: string;
  select: (tasks: readonly Task[], today: IsoDate) => Task[];
  /** Empty-state `canAdd` shows an "Add task" action. */
  empty: { icon: ReactNode; title: string; body: string; canAdd: boolean };
  /** Defaults for a task created from this view */
  defaults: (today: IsoDate) => { dueDate?: string };
  /** Shows the one-line "Add a task…" input (due today). */
  quickAdd?: boolean;
}

const VIEWS = {
  today: {
    title: 'Today',
    select: dayTasks,
    empty: {
      icon: <Sun className="size-6" />,
      title: 'Nothing due today',
      body: 'Enjoy the open space, or add something for later today.',
      canAdd: true,
    },
    defaults: (today) => ({ dueDate: today }),
    quickAdd: true,
  },
  upcoming: {
    title: 'Upcoming',
    select: upcomingTasks,
    empty: {
      icon: <CalendarClock className="size-6" />,
      title: 'Nothing coming up',
      body: 'Tasks with a future due date will show here.',
      canAdd: true,
    },
    defaults: (today) => ({ dueDate: addDaysIso(today, 1) }),
  },
  overdue: {
    title: 'Overdue',
    select: overdueTasks,
    empty: {
      icon: <PartyPopper className="size-6" />,
      title: "You're all caught up",
      body: 'No overdue tasks.',
      canAdd: false,
    },
    defaults: () => ({}),
  },
  completed: {
    title: 'Completed',
    select: (tasks) => completedTasks(tasks),
    empty: {
      icon: <CircleCheck className="size-6" />,
      title: 'No completed tasks yet',
      body: 'Tasks you finish will collect here.',
      canAdd: false,
    },
    defaults: () => ({}),
  },
  all: {
    title: 'All tasks',
    select: (tasks) => allTasks(tasks),
    empty: {
      icon: <ListTodo className="size-6" />,
      title: 'No tasks yet',
      body: 'Add your first task. Only a title is required.',
      canAdd: true,
    },
    defaults: () => ({}),
  },
} satisfies Record<string, ViewConfig>;

export type TaskView = keyof typeof VIEWS;

/** Today, Upcoming, Overdue, Completed and All tasks: one page, five configs. */
export function TaskViewPage({ view }: { view: TaskView }) {
  const config: ViewConfig = VIEWS[view];
  const { workspace } = useWorkspace();
  const tasks = useTasks(workspace.id);
  const toggleTask = useToggleTask(workspace.id);
  const [editing, setEditing] = useState<Task | null>(null);
  const { data: categories = [] } = useCategories(workspace.id);
  const isMobile = useBreakpoint() === 'mobile';
  const today = todayLocal();

  const { held, hold } = useHeldOrder();
  const quickAdd = useQuickAdd(workspace.id);

  // QuickAdds the server doesn't have yet, by id. Skip any the list already holds.
  const unsaved = useMemo(() => {
    const saved = new Set(tasks.data?.map((t) => t.id));
    return new Map(
      quickAdd.unsaved.filter((u) => !saved.has(u.task.id)).map((u) => [u.task.id, u]),
    );
  }, [tasks.data, quickAdd.unsaved]);

  // Just-toggled rows keep their place for a moment (see useHeldOrder).
  const rows = useMemo(() => {
    const all = [...(tasks.data ?? []), ...[...unsaved.values()].map((u) => u.task)];
    return orderAsBefore(all, held, (list) => config.select(list, today));
  }, [config, tasks.data, unsaved, held, today]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const defaults = config.defaults(today);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
        {config.title}
      </h1>

      {config.quickAdd ? <QuickAdd onAdd={(title) => quickAdd.add(title, today)} /> : null}

      <TaskList
        tasks={rows}
        categories={categoryMap}
        today={today}
        loading={tasks.isPending}
        error={tasks.isError}
        onRetry={() => void tasks.refetch()}
        unsaved={unsaved}
        onOpen={setEditing}
        onToggle={(task) => {
          // One save at a time: a second tap would be based on an outdated version.
          if (toggleTask.isPending) return;
          hold(task);
          toggleTask.mutate(task);
        }}
        empty={
          <EmptyState
            icon={config.empty.icon}
            title={config.empty.title}
            body={config.empty.body}
            action={
              config.empty.canAdd ? <NewTaskButton label="Add task" defaults={defaults} /> : null
            }
          />
        }
      />

      {isMobile ? <NewTaskButton fab defaults={defaults} /> : null}

      {/* Mounted only while open, so it starts fresh from the tapped task each time. */}
      {editing ? <EditTaskDialog task={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
