import { Navigate, useParams } from 'react-router';
import { ListTodo } from 'lucide-react';
import { EmptyState, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { CategoryBadge } from './CategoryBadge';
import { useCategories } from './useCategories';

/**
 * Category tasks (`/w/:id/c/:categoryId`). will implement later in Phase 3; until then a category
 * always has none, so this shows its §3.4 empty state. An unknown or deleted category sends the
 * user to Manage categories (§8.3.9).
 */
export function CategoryPage() {
  const { categoryId } = useParams();
  const { workspace } = useWorkspace();
  const { data: categories, isPending, isError, refetch } = useCategories(workspace.id);

  if (isPending) return <Skeleton rows={3} />;
  if (isError) {
    return <LoadError message="We couldn't load this category." onRetry={() => void refetch()} />;
  }

  const category = categories.find((c) => c.id === categoryId);
  if (!category) return <Navigate to={`/w/${workspace.id}/categories`} replace />;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start gap-3">
        <CategoryBadge color={category.color} icon={category.icon} size="lg" />
        <div className="min-w-0">
          <h1 className="font-display text-[28px] leading-[1.2] font-semibold break-words lg:text-[30px]">
            {category.name}
          </h1>
          {category.description ? <p className="mt-1 text-text-2">{category.description}</p> : null}
        </div>
      </header>
      <EmptyState
        icon={<ListTodo className="size-6" />}
        title={`No tasks in ${category.name}`}
        body={`Tasks you add here are filed under ${category.name}.`}
      />
    </div>
  );
}
