import { useState } from 'react';
import { ListTodo, Plus, Sparkles } from 'lucide-react';
import { Button, EmptyState, Skeleton } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useCategoryDialogs } from '@/features/categories/categoryDialogsContext';
import { useCategories } from '@/features/categories/useCategories';
import { greeting, longDate } from './greeting';

/**
 * Dashboard, first-time state. A new workspace always has zero categories and zero tasks
 * so this is the "Start organizing your day" card.
 */
export function DashboardPage() {
  const { profile } = useAuth();
  const { workspace } = useWorkspace();
  const [now] = useState(() => new Date());
  const { openCreate } = useCategoryDialogs();
  const categories = useCategories(workspace.id);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
          {greeting(now, profile?.display_name ?? workspace.displayName)}
        </h1>
        <p className="mt-1 text-text-2">{longDate(now)}</p>
      </header>
      {categories.isPending ? (
        <Skeleton rows={2} />
      ) : categories.data?.length ? (
        // Categories exist but tasks arrive in Phase 3, so there are none yet.
        <EmptyState
          icon={<ListTodo className="size-6" />}
          title="No tasks yet"
          body="Add your first task. Only a title is required."
        />
      ) : (
        <EmptyState
          icon={<Sparkles className="size-6" />}
          title="Start organizing your day"
          body="Create your first category to organize your everyday tasks."
          action={
            <Button icon={<Plus className="size-4" />} onClick={openCreate}>
              Create Category
            </Button>
          }
        />
      )}
    </div>
  );
}
