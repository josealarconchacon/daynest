import { useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { ListFilter, ListTodo, Pencil, Trash2 } from 'lucide-react';
import { Button, EmptyState, IconButton, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { EditTaskDialog } from '@/features/tasks/EditTaskDialog';
import { NewTaskButton } from '@/features/tasks/NewTaskButton';
import { categoryTasks, refineTasks } from '@/features/tasks/selectors';
import { TaskFilters } from '@/features/tasks/TaskFilters';
import { TaskList } from '@/features/tasks/TaskList';
import { useTaskFilters } from '@/features/tasks/useTaskFilters';
import { useTasks, type Task } from '@/features/tasks/useTasks';
import { useToggleTask } from '@/features/tasks/useTaskMutations';
import { useBreakpoint } from '@/lib/breakpoints';
import { useToday } from '@/lib/useToday';
import { CategoryBadge } from './CategoryBadge';
import { useCategoryDialogs } from './categoryDialogsContext';
import { useCategories } from './useCategories';

/** One category's tasks (§3.5 "Category"). New tasks here are filed under it. */
export function CategoryPage() {
  const { categoryId } = useParams();
  const { workspace, isOwner } = useWorkspace();
  const { data: categories, isPending, isError, refetch } = useCategories(workspace.id);
  const { openEdit, openDelete } = useCategoryDialogs();
  const tasks = useTasks(workspace.id);
  const toggleTask = useToggleTask(workspace.id);
  const [editing, setEditing] = useState<Task | null>(null);
  const filters = useTaskFilters();
  const { priority, sort } = filters;
  const isMobile = useBreakpoint() === 'mobile';
  // Changes at local midnight, so due labels and overdue dates stay right.
  const today = useToday();

  // Hooks run before the early returns below (React's rules of hooks).
  // The category's tasks before the priority filter: decides which empty state shows.
  const inCategory = useMemo(
    () => (categoryId ? categoryTasks(tasks.data ?? [], categoryId) : []),
    [tasks.data, categoryId],
  );
  const rows = useMemo(
    () => refineTasks(inCategory, { priority, sort }),
    [inCategory, priority, sort],
  );
  const categoryMap = useMemo(
    () => new Map((categories ?? []).map((c) => [c.id, c])),
    [categories],
  );

  if (isPending) return <Skeleton rows={3} />;
  if (isError) {
    return <LoadError message="We couldn't load this category." onRetry={() => void refetch()} />;
  }

  const category = categories.find((c) => c.id === categoryId);
  if (!category) return <Navigate to={`/w/${workspace.id}/categories`} replace />;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start gap-3">
        <CategoryBadge color={category.color} icon={category.icon} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[28px] leading-[1.2] font-semibold break-words lg:text-[30px]">
            {category.name}
          </h1>
          {category.description ? <p className="mt-1 text-text-2">{category.description}</p> : null}
        </div>
        {/* Only the owner can change or delete a category (also enforced by the server). */}
        {isOwner ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<Pencil className="size-4" />}
              onClick={() => openEdit(category.id)}
            >
              Edit
            </Button>
            <IconButton
              aria-label="Delete category"
              onClick={() => openDelete(category.id)}
              className="-my-1.5 hover:bg-danger-soft hover:text-danger lg:my-0"
            >
              <Trash2 aria-hidden className="size-4" />
            </IconButton>
          </>
        ) : null}
      </header>

      {inCategory.length > 0 ? (
        <TaskFilters
          priority={priority}
          sort={sort}
          onPriorityChange={filters.setPriority}
          onSortChange={filters.setSort}
        />
      ) : null}

      <TaskList
        tasks={rows}
        categories={categoryMap}
        today={today}
        loading={tasks.isPending}
        error={tasks.isError}
        onRetry={() => void tasks.refetch()}
        onOpen={setEditing}
        onToggle={(task) => {
          // One save at a time: a second tap would be based on an outdated version.
          if (!toggleTask.isPending) toggleTask.mutate(task);
        }}
        empty={
          priority && inCategory.length > 0 ? (
            <EmptyState
              icon={<ListFilter className="size-6" />}
              title={`No ${priority}-priority tasks here`}
              body="Change the priority filter to see the rest."
            />
          ) : (
            <EmptyState
              icon={<ListTodo className="size-6" />}
              title={`No tasks in ${category.name}`}
              body={`Tasks you add here are filed under ${category.name}.`}
              action={<NewTaskButton label="Add task" defaults={{ categoryId: category.id }} />}
            />
          )
        }
      />

      {isMobile ? <NewTaskButton fab defaults={{ categoryId: category.id }} /> : null}

      {/* Mounted only while open, so it starts fresh from the tapped task each time. */}
      {editing ? <EditTaskDialog task={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
