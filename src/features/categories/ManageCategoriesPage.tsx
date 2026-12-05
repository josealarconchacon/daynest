import { Link } from 'react-router';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Button, EmptyState, IconButton, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { CategoryBadge } from './CategoryBadge';
import { useCategoryDialogs } from './categoryDialogsContext';
import { useCategories } from './useCategories';

/**
 * Manage categories: list, create, edit and delete.
 */
export function ManageCategoriesPage() {
  const { workspace } = useWorkspace();
  const { openCreate, openEdit, openDelete } = useCategoryDialogs();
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
            <li key={c.id} className="flex items-center gap-1 pr-2">
              <Link
                to={`/w/${workspace.id}/c/${c.id}`}
                className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-3 outline-none hover:bg-hover focus-visible:bg-hover"
              >
                <CategoryBadge color={c.color} icon={c.icon} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  {c.description ? (
                    <span className="block truncate text-[13px] text-muted">{c.description}</span>
                  ) : null}
                </span>
              </Link>
              <IconButton aria-label={`Edit ${c.name}`} onClick={() => openEdit(c.id)}>
                <Pencil aria-hidden className="size-4" />
              </IconButton>
              <IconButton
                aria-label={`Delete ${c.name}`}
                onClick={() => openDelete(c.id)}
                className="hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 aria-hidden className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
