import { Navigate, useParams } from 'react-router';
import { ListTodo, Pencil, Trash2 } from 'lucide-react';
import { Button, EmptyState, IconButton, LoadError, Skeleton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { CategoryBadge } from './CategoryBadge';
import { useCategoryDialogs } from './categoryDialogsContext';
import { useCategories } from './useCategories';

export function CategoryPage() {
  const { categoryId } = useParams();
  const { workspace } = useWorkspace();
  const { data: categories, isPending, isError, refetch } = useCategories(workspace.id);
  const { openEdit, openDelete } = useCategoryDialogs();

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
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[28px] leading-[1.2] font-semibold break-words lg:text-[30px]">
            {category.name}
          </h1>
          {category.description ? <p className="mt-1 text-text-2">{category.description}</p> : null}
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={<Pencil className="size-4" />}
          onClick={() => openEdit(category.id)}
        >
          Edit
        </Button>
        <IconButton
          aria-label="Delete category"
          onClick={() => openDelete(category.id)}
          className="-my-1.5 hover:bg-danger-soft hover:text-danger lg:my-0"
        >
          <Trash2 aria-hidden className="size-4" />
        </IconButton>
      </header>
      <EmptyState
        icon={<ListTodo className="size-6" />}
        title={`No tasks in ${category.name}`}
        body={`Tasks you add here are filed under ${category.name}.`}
      />
    </div>
  );
}
