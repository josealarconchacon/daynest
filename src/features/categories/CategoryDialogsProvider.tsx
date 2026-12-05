import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { CategoryForm } from './CategoryForm';
import { DeleteCategoryForm } from './DeleteCategoryForm';
import { EditCategoryForm } from './EditCategoryForm';
import { CategoryDialogsContext, type CategoryDialogsValue } from './categoryDialogsContext';
import { suggestColor } from './palette';
import { useCategories, useCreateCategory } from './useCategories';

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; categoryId: string }
  | { kind: 'delete'; categoryId: string }
  | null;

/** Renders the category dialogs once for the whole workspace and exposes openers via context. */
export function CategoryDialogsProvider({ children }: { children: ReactNode }) {
  const { workspace } = useWorkspace();
  const { data: categories = [] } = useCategories(workspace.id);
  const createCategory = useCreateCategory(workspace.id);
  const [dialog, setDialog] = useState<DialogState>(null);

  const value = useMemo<CategoryDialogsValue>(
    () => ({
      openCreate: () => setDialog({ kind: 'create' }),
      openEdit: (categoryId) => setDialog({ kind: 'edit', categoryId }),
      openDelete: (categoryId) => setDialog({ kind: 'delete', categoryId }),
    }),
    [],
  );
  const close = () => setDialog(null);

  // Always edit the freshest cached row. If it disappears (e.g. deleted), the dialog closes.
  const editing =
    dialog?.kind === 'edit' ? categories.find((c) => c.id === dialog.categoryId) : undefined;
  const deleting =
    dialog?.kind === 'delete' ? categories.find((c) => c.id === dialog.categoryId) : undefined;

  return (
    <CategoryDialogsContext.Provider value={value}>
      {children}
      <ResponsiveDialog
        open={dialog?.kind === 'create'}
        onOpenChange={(open) => !open && close()}
        title="New category"
        maxWidth={480}
      >
        {dialog?.kind === 'create' ? (
          <CategoryForm
            initial={{
              name: '',
              description: '',
              color: suggestColor(categories.map((c) => c.color)),
              icon: null,
            }}
            categories={categories}
            submitLabel="Create category"
            onCancel={close}
            onSubmit={async (input) => {
              await createCategory.mutateAsync(input);
              toast('Category created');
              close();
            }}
          />
        ) : null}
      </ResponsiveDialog>
      <ResponsiveDialog
        open={!!editing}
        onOpenChange={(open) => !open && close()}
        title="Edit category"
        maxWidth={480}
      >
        {editing ? (
          // key: a different category starts a fresh form (and a fresh base version).
          <EditCategoryForm
            key={editing.id}
            workspaceId={workspace.id}
            category={editing}
            categories={categories}
            onClose={close}
          />
        ) : null}
      </ResponsiveDialog>
      <ResponsiveDialog
        open={!!deleting}
        onOpenChange={(open) => !open && close()}
        title="Delete category"
        maxWidth={480}
      >
        {deleting ? (
          <DeleteCategoryForm
            key={deleting.id}
            workspaceId={workspace.id}
            category={deleting}
            onClose={close}
          />
        ) : null}
      </ResponsiveDialog>
    </CategoryDialogsContext.Provider>
  );
}
