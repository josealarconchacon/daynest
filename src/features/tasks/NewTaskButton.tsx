import { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useCategories } from '@/features/categories/useCategories';
import { cn } from '@/lib/cn';
import { emptyTaskForm } from './schema';
import { TaskForm } from './TaskForm';
import { useCreateTask } from './useTaskMutations';

/**
 * A "New task" button with its own create dialog (a bottom sheet on mobile).
 * `defaults` pre-fill the form, e.g. today's date on the Today page.
 */
export function NewTaskButton({
  defaults,
  iconOnly = false,
  className,
}: {
  defaults?: { dueDate?: string; categoryId?: string };
  /** Collapsed sidebar: just the + icon. */
  iconOnly?: boolean;
  className?: string;
}) {
  const { workspace } = useWorkspace();
  const { data: categories = [] } = useCategories(workspace.id);
  const createTask = useCreateTask(workspace.id);
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* REVIEW: add type="button" so this can never submit a form it ends up inside. */}
      <Button
        icon={<Plus className="size-4" />}
        onClick={() => setOpen(true)}
        aria-label={iconOnly ? 'New task' : undefined}
        title={iconOnly ? 'New task' : undefined}
        className={cn(iconOnly && 'size-10 px-0', className)}
      >
        {iconOnly ? null : 'New task'}
      </Button>

      <ResponsiveDialog open={open} onOpenChange={setOpen} title="New task" maxWidth={540}>
        {open ? (
          <TaskForm
            initial={emptyTaskForm(defaults)}
            categories={categories}
            submitLabel="Create task"
            onCancel={() => setOpen(false)}
            onSubmit={async (input) => {
              await createTask.mutateAsync(input);
              toast('Task created');
              setOpen(false);
            }}
          />
        ) : null}
      </ResponsiveDialog>
    </>
  );
}
