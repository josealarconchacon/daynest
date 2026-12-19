import { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { DEFAULT_CATEGORY_COLOR } from '@/features/categories/palette';
import { useCategories, useCreateCategory } from '@/features/categories/useCategories';
import { cn } from '@/lib/cn';
import { emptyTaskForm } from './schema';
import { TaskForm } from './TaskForm';
import { useCreateTask } from './useTaskMutations';

export function NewTaskButton({
  defaults,
  label = 'New task',
  iconOnly = false,
  fab = false,
  className,
}: {
  defaults?: { dueDate?: string; categoryId?: string };
  label?: string;
  /** Collapsed sidebar: just the + icon. */
  iconOnly?: boolean;
  /** Mobile: round floating + button above the tab bar (§3.2). */
  fab?: boolean;
  className?: string;
}) {
  const showText = !iconOnly && !fab;
  const { workspace, isOwner } = useWorkspace();
  const { data: categories = [] } = useCategories(workspace.id);
  const createTask = useCreateTask(workspace.id);
  const createCategory = useCreateCategory(workspace.id);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        icon={<Plus className="size-4" />}
        onClick={() => setOpen(true)}
        aria-label={showText ? undefined : label}
        title={showText ? undefined : label}
        className={cn(
          iconOnly && 'size-10 px-0',
          fab &&
            'fixed right-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-30 size-[58px] rounded-full px-0 shadow-modal [&_svg]:size-6',
          className,
        )}
      >
        {showText ? label : null}
      </Button>

      <ResponsiveDialog open={open} onOpenChange={setOpen} title="New task" maxWidth={540}>
        {open ? (
          <TaskForm
            // In a shared workspace a task must go in a shared category: start with the first.
            initial={emptyTaskForm(
              isOwner
                ? defaults
                : { ...defaults, categoryId: defaults?.categoryId ?? categories[0]?.id },
            )}
            categories={categories}
            requireCategory={!isOwner}
            submitLabel="Create task"
            onCancel={() => setOpen(false)}
            onSubmit={async (input) => {
              await createTask.mutateAsync(input);
              toast('Task created');
              setOpen(false);
            }}
            // Only the owner can create categories.
            onCreateCategory={
              isOwner
                ? async (name) => {
                    // Name only; color and icon can be changed on the Categories page.
                    const category = await createCategory.mutateAsync({
                      name,
                      description: '',
                      color: DEFAULT_CATEGORY_COLOR,
                      icon: null,
                    });
                    return category.id;
                  }
                : undefined
            }
          />
        ) : null}
      </ResponsiveDialog>
    </>
  );
}
