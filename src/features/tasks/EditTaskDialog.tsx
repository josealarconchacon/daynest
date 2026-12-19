import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { DEFAULT_CATEGORY_COLOR } from '@/features/categories/palette';
import { useCategories, useCreateCategory } from '@/features/categories/useCategories';
import { GENERIC_ERROR, OFFLINE_ERROR, isNetworkError } from '@/lib/errors';
import { ConflictDialog } from './ConflictDialog';
import { taskToForm, type TaskInput } from './schema';
import { TaskForm } from './TaskForm';
import {
  TaskConflictError,
  TaskDeletedError,
  useDeleteTask,
  useUpdateTask,
} from './useTaskMutations';
import type { Task } from './useTasks';

export function EditTaskDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const { workspace, isOwner } = useWorkspace();
  const { data: categories = [] } = useCategories(workspace.id);
  const updateTask = useUpdateTask(workspace.id);
  const deleteTask = useDeleteTask(workspace.id);
  const createCategory = useCreateCategory(workspace.id);
  const categoryNames = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const [base, setBase] = useState(task);
  // Set when a save hit someone else's change: their task and what this user typed.
  const [conflict, setConflict] = useState<{ latest: Task; mine: TaskInput } | null>(null);

  /** Saves `input` over `from`. Rethrows only errors the caller should show. */
  async function save(from: Task, input: TaskInput) {
    try {
      await updateTask.mutateAsync({ task: from, input });
    } catch (error) {
      if (error instanceof TaskDeletedError) {
        toast.error('Someone else deleted this task.');
        onClose();
        return;
      }
      if (error instanceof TaskConflictError && error.latest) {
        setConflict({ latest: error.latest, mine: input });
        return;
      }
      throw error;
    }
    toast('Task saved');
    onClose();
  }

  return (
    <>
      <ResponsiveDialog
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title="Edit task"
        maxWidth={540}
      >
        <TaskForm
          // A new key restarts the form, so it shows the version in `base`.
          key={base.version}
          initial={taskToForm(base)}
          categories={categories}
          // In a workspace shared with you, a task can't leave the shared categories.
          requireCategory={!isOwner}
          showStatus
          submitLabel="Save changes"
          onCancel={onClose}
          // Errors that reach TaskForm (offline, other) show inline.
          onSubmit={(input) => save(base, input)}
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

        {}
        <div className="mt-5 border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            icon={<Trash2 className="size-4" />}
            className="text-danger hover:text-danger"
            onClick={() => {
              deleteTask.mutate(base);
              onClose();
            }}
          >
            Delete task
          </Button>
        </div>
      </ResponsiveDialog>

      {conflict ? (
        <ConflictDialog
          latest={conflict.latest}
          mine={conflict.mine}
          categories={categoryNames}
          onCancel={() => setConflict(null)}
          onReviewLatest={() => {
            // The form reloads with their version; the user re-applies their edits.
            setBase(conflict.latest);
            setConflict(null);
          }}
          onSaveMine={async () => {
            // Saving over `latest` passes the version check: an on-purpose overwrite.
            try {
              await save(conflict.latest, conflict.mine);
            } catch (error) {
              setConflict(null);
              toast.error(isNetworkError(error) ? OFFLINE_ERROR : GENERIC_ERROR);
            }
          }}
        />
      ) : null}
    </>
  );
}
