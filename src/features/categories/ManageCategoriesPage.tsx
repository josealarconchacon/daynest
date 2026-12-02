import { Link } from 'react-router';
import { Plus, Sparkles } from 'lucide-react';
import { Button, EmptyState, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { CategoryBadge } from './CategoryBadge';
import { useCategoryDialogs } from './categoryDialogsContext';
import { useCategories } from './useCategories';

/**
 * Manage categories. 2a lists categories and creates new ones;
 * edit (2b), delete (2c) and reorder (2d) controls are added to each row next.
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
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {categories.map((c) => (
            <li key={c.id}>
              <Link
                to={`/w/${workspace.id}/c/${c.id}`}
                className="flex min-h-14 items-center gap-3 px-4 py-3 outline-none hover:bg-hover focus-visible:bg-hover"
              >
                <CategoryBadge color={c.color} icon={c.icon} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  {c.description ? (
                    <span className="block truncate text-[13px] text-muted">{c.description}</span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
