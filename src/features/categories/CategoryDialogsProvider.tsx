import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { CategoryForm } from './CategoryForm';
import { CategoryDialogsContext, type CategoryDialogsValue } from './categoryDialogsContext';
import { suggestColor } from './palette';
import { useCategories, useCreateCategory } from './useCategories';

type DialogState = { kind: 'create' } | null;

/** Renders the category dialogs once for the whole workspace and exposes openers via context. */
export function CategoryDialogsProvider({ children }: { children: ReactNode }) {
  const { workspace } = useWorkspace();
  const { data: categories = [] } = useCategories(workspace.id);
  const createCategory = useCreateCategory(workspace.id);
  const [dialog, setDialog] = useState<DialogState>(null);

  const value = useMemo<CategoryDialogsValue>(
    () => ({ openCreate: () => setDialog({ kind: 'create' }) }),
    [],
  );
  const close = () => setDialog(null);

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
    </CategoryDialogsContext.Provider>
  );
}
