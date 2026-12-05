import { Plus, Sparkles } from 'lucide-react';
import { Button, EmptyState, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { CategoryManagerList } from './CategoryManagerList';
import { useCategoryDialogs } from './categoryDialogsContext';
import { useCategories } from './useCategories';

/**
 * Manage categories: list, create, edit, delete and reorder.
 */
export function ManageCategoriesPage() {
  const { workspace } = useWorkspace();
  const { openCreate } = useCategoryDialogs();
  const { data: categories, isPending, isError, refetch } = useCategories(workspace.id);

  const createButton = (
    <Button icon={<Plus className="size-4" />} onClick={openCreate}>
      Create Category
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
          Manage categories
        </h1>
        {categories?.length ? createButton : null}
      </header>

      {isPending ? (
        <Skeleton rows={3} />
      ) : isError ? (
        <LoadError message="We couldn't load your categories." onRetry={() => void refetch()} />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="size-6" />}
          title="Start organizing your day"
          body="Create your first category to organize your everyday tasks."
          action={createButton}
        />
      ) : (
        <CategoryManagerList workspaceId={workspace.id} categories={categories} />
      )}
    </div>
  );
}
