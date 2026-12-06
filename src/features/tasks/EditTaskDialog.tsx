import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useCategories } from '@/features/categories/useCategories';
import { taskToForm } from './schema';
import { TaskForm } from './TaskForm';
import { TaskConflictError, TaskDeletedError, useUpdateTask } from './useTaskMutations';
import type { Task } from './useTasks';

export function EditTaskDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const { workspace } = useWorkspace();
  const { data: categories = [] } = useCategories(workspace.id);
  const updateTask = useUpdateTask(workspace.id);

  // REVIEW: this type is hard to read. A named type for it already exists; use that.
  async function save(input: Parameters<typeof updateTask.mutateAsync>[0]['input']) {
    try {
      await updateTask.mutateAsync({ task, input });
    } catch (error) {
      if (error instanceof TaskDeletedError) {
        toast.error('Someone else deleted this task.');
        onClose();
        return;
      }
      if (error instanceof TaskConflictError) {
        // Keep the form and what was typed. 3h-3 replaces this with the Conflict dialog.
        toast.error('Someone else just changed this task, so your changes were not saved.');
        return;
      }
      throw error; // TaskForm shows the offline or generic message.
    }
    toast('Task saved');
    onClose();
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Edit task"
      maxWidth={540}
    >
      <TaskForm
        initial={taskToForm(task)}
        categories={categories}
        showStatus
        submitLabel="Save changes"
        onCancel={onClose}
        onSubmit={save}
      />
    </ResponsiveDialog>
  );
}
