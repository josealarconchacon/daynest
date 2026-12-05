import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button, FormError, Skeleton } from '@/components';
import { categoryErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/cn';
import { deleteButtonLabel, deletedToast, taskCount, type DeleteMode } from './deleteCopy';
import {
  categoriesKey,
  useCategoryTaskCount,
  useDeleteCategory,
  type Category,
} from './useCategories';

/**
 * §8.3.9 Delete category. Always confirms. When the category has tasks the user chooses what
 * happens to them: "Keep the tasks" (default, the safe choice) or "Delete the tasks too".
 * Never deletes tasks without saying so on the button itself.
 */
export function DeleteCategoryForm({
  workspaceId,
  category,
  onClose,
}: {
  workspaceId: string;
  category: Category;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const count = useCategoryTaskCount(category.id);
  const deleteCategory = useDeleteCategory(workspaceId);
  const [mode, setMode] = useState<DeleteMode>('unassign');
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      // The server's count is the truth: tasks may have changed since the dialog opened.
      const n = await deleteCategory.mutateAsync({ id: category.id, mode });
      toast(deletedToast(mode, n));
      onClose();
    } catch (err) {
      const message = categoryErrorMessage(err, category.name);
      if ((err as { code?: string }).code === 'P0002') {
        // Someone else deleted it first: nothing left to do here.
        toast.error(message);
        void queryClient.invalidateQueries({ queryKey: categoriesKey(workspaceId) });
        onClose();
        return;
      }
      setError(message);
    }
  }

  if (count.isPending) return <Skeleton rows={2} delayMs={0} />;
  if (count.isError) {
    return (
      <div className="flex flex-col gap-4">
        <FormError message="We couldn't check this category's tasks." />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void count.refetch()}>Try again</Button>
        </div>
      </div>
    );
  }

  const n = count.data;
  const deleting = deleteCategory.isPending;

  return (
    <div className="flex flex-col gap-5">
      {n === 0 ? (
        <p className="text-text-2">
          Delete <strong className="text-text">"{category.name}"</strong>? This can't be undone.
        </p>
      ) : (
        <fieldset disabled={deleting} className="flex flex-col gap-3">
          <legend className="mb-3 text-text-2">
            <strong className="text-text">"{category.name}"</strong> has {taskCount(n)}. What should
            happen to {n === 1 ? 'it' : 'them'}?
          </legend>
          <ModeOption
            checked={mode === 'unassign'}
            onChange={() => setMode('unassign')}
            title="Keep the tasks"
            body={`${n === 1 ? 'It moves' : 'They move'} to No category.`}
          />
          <ModeOption
            checked={mode === 'delete_tasks'}
            onChange={() => setMode('delete_tasks')}
            title="Delete the tasks too"
            body={`${taskCount(n)} will be deleted for everyone in this workspace.`}
            danger
          />
        </fieldset>
      )}

      <FormError message={error} />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={deleting}>
          Cancel
        </Button>
        <Button variant="danger" loading={deleting} onClick={() => void confirm()}>
          {deleteButtonLabel(mode, n)}
        </Button>
      </div>
    </div>
  );
}

function ModeOption({
  checked,
  onChange,
  title,
  body,
  danger = false,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  body: string;
  danger?: boolean;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
        checked
          ? danger
            ? 'border-danger bg-danger-soft'
            : 'border-accent bg-accent-soft'
          : 'border-border-strong hover:bg-hover',
      )}
    >
      <input
        type="radio"
        name="delete-mode"
        checked={checked}
        onChange={onChange}
        className={cn('mt-1 size-4', danger ? 'accent-danger' : 'accent-accent')}
      />
      <span>
        <span className={cn('block font-medium', danger && 'text-danger')}>{title}</span>
        <span className="block text-sm text-text-2">{body}</span>
      </span>
    </label>
  );
}
