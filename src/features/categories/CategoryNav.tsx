import { NavLink } from 'react-router';
import { Plus } from 'lucide-react';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { cn } from '@/lib/cn';
import { CategoryBadge } from './CategoryBadge';
import { useCategoryDialogs } from './categoryDialogsContext';
import { useCategories } from './useCategories';

const sectionLabel = 'text-xs font-semibold tracking-[0.06em] text-muted uppercase';

const itemClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex h-9 items-center gap-2.5 rounded-sm px-2.5 text-sm font-medium outline-none transition-colors duration-150',
    'focus-visible:outline-2 focus-visible:outline-accent',
    isActive ? 'bg-accent-soft text-accent-ink' : 'text-text-2 hover:bg-hover hover:text-text',
  );

/**
 * Sidebar "Categories" section: user-created categories, with a + button for the owner.
 * In a workspace shared with you it lists only the shared categories, and has no +.
 */
export function CategoryNav() {
  const { workspace, isOwner } = useWorkspace();
  const { openCreate } = useCategoryDialogs();
  const { data: categories, isPending, isError } = useCategories(workspace.id);

  return (
    <section className="mt-6" aria-labelledby="sidebar-categories">
      <div className="flex items-center justify-between pr-1 pl-2.5">
        <h2 id="sidebar-categories" className={sectionLabel}>
          Categories
        </h2>
        {isOwner ? (
          <button
            type="button"
            onClick={openCreate}
            aria-label="Create category"
            title="Create category"
            className="grid size-7 place-items-center rounded-sm text-muted hover:bg-hover hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Plus aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      {isPending ? null : isError ? (
        <p className="mt-2 px-2.5 text-[13px] text-muted">Couldn't load categories.</p>
      ) : categories.length === 0 ? (
        <p className="mt-2 px-2.5 text-[13px] text-muted">
          No categories yet. Create one to start organizing.
        </p>
      ) : (
        <ul className="mt-1 flex flex-col gap-0.5">
          {categories.map((c) => (
            <li key={c.id}>
              <NavLink to={`/w/${workspace.id}/c/${c.id}`} className={itemClass}>
                <CategoryBadge color={c.color} icon={c.icon} size="sm" />
                <span className="truncate">{c.name}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Collapsed sidebar: color dots only, the name as tooltip and accessible label (§4.4). */
export function CategoryDots() {
  const { workspace } = useWorkspace();
  const { data: categories = [] } = useCategories(workspace.id);
  if (categories.length === 0) return null;

  return (
    <ul className="mt-3 flex flex-col items-center gap-0.5 border-t border-border pt-3">
      {categories.map((c) => (
        <li key={c.id}>
          <NavLink
            to={`/w/${workspace.id}/c/${c.id}`}
            title={c.name}
            aria-label={c.name}
            className={({ isActive }) =>
              cn(
                'grid size-9 place-items-center rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-accent',
                isActive ? 'bg-accent-soft' : 'hover:bg-hover',
              )
            }
          >
            <CategoryBadge color={c.color} icon={null} size="sm" />
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
