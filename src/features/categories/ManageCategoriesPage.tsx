import { Link } from 'react-router';
import { Plus, Sparkles } from 'lucide-react';
import { Button, EmptyState, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { CategoryBadge } from './CategoryBadge';
import { CategoryManagerList } from './CategoryManagerList';
import { useCategoryDialogs } from './categoryDialogsContext';
import { useCategories } from './useCategories';

/**
 * Manage categories: list, create, edit, delete and reorder.
 * In a workspace shared with you: just the shared categories, read only.
 */
export function ManageCategoriesPage() {
  const { workspace, isOwner } = useWorkspace();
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
        {isOwner && categories?.length ? createButton : null}
      </header>

      {isPending ? (
        <Skeleton rows={3} />
      ) : isError ? (
        <LoadError message="We couldn't load your categories." onRetry={() => void refetch()} />
      ) : !isOwner ? (
        <SharedCategories workspaceId={workspace.id} categories={categories} />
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

/** The categories shared with you here. Only the owner can change them. */
function SharedCategories({
  workspaceId,
  categories,
}: {
  workspaceId: string;
  categories: readonly { id: string; name: string; color: string; icon: string | null }[];
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-text-2">
        These categories were shared with you. You can add and edit their tasks; only the workspace
        owner can rename, reorder or delete them.
      </p>
      <ul className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-2">
        {categories.map((c) => (
          <li key={c.id}>
            <Link
              to={`/w/${workspaceId}/c/${c.id}`}
              className="flex min-h-11 items-center gap-3 rounded-md px-3 font-medium hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent lg:min-h-10"
            >
              <CategoryBadge color={c.color} icon={c.icon} />
              <span className="truncate">{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
