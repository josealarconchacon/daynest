import { useState } from 'react';
import { toast } from 'sonner';
import { CategoryForm } from './CategoryForm';
import { isSameCategory, type CategoryInput } from './schema';
import { CategoryConflictError, useUpdateCategory, type Category } from './useCategories';

/**
 * Edit flow with optimistic concurrency (§5.6, §8.3.8).
 *
 * `baseVersion` is the version the user started editing from. Saving sends it along; if someone
 * else saved in between, the update matches nothing and we get a CategoryConflictError:
 * - changed → keep the user's input, show what it is now, and move `baseVersion` to the latest
 *   version. Saving again is then a deliberate overwrite; Cancel keeps their version.
 * - deleted → nothing left to edit: close and say so.
 */
export function EditCategoryForm({
  workspaceId,
  category,
  categories,
  onClose,
}: {
  workspaceId: string;
  category: Category;
  categories: readonly Category[];
  onClose: () => void;
}) {
  const updateCategory = useUpdateCategory(workspaceId);
  const [baseVersion, setBaseVersion] = useState(category.version);
  const [conflictName, setConflictName] = useState<string | null>(null);

  const original: CategoryInput = {
    name: category.name,
    description: category.description,
    color: category.color as CategoryInput['color'],
    icon: category.icon as CategoryInput['icon'],
  };

  async function save(input: CategoryInput) {
    // Nothing changed (and no conflict to resolve): don't bump the version or log an edit.
    if (!conflictName && isSameCategory(original, input)) {
      onClose();
      return;
    }
    try {
      await updateCategory.mutateAsync({ id: category.id, baseVersion, input });
      toast('Category updated');
      onClose();
    } catch (err) {
      if (!(err instanceof CategoryConflictError)) throw err; // the form shows it
      if (!err.latest) {
        toast.error('Someone else deleted this category.');
        onClose();
        return;
      }
      setBaseVersion(err.latest.version);
      setConflictName(err.latest.name);
    }
  }

  return (
    <CategoryForm
      initial={original}
      categories={categories}
      exceptId={category.id}
      notice={
        conflictName ? (
          <>
            Someone else changed this category while you were editing. It's now saved as{' '}
            <strong>"{conflictName}"</strong>. Save again to replace it with your version, or cancel
            to keep theirs.
          </>
        ) : null
      }
      submitLabel={conflictName ? 'Save my version' : 'Save changes'}
      onCancel={onClose}
      onSubmit={save}
    />
  );
}
