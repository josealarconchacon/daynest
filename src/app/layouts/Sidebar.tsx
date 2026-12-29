import { NavLink } from 'react-router';
import { PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { useAuth } from '@/app/providers/authContext';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useMyWorkspaces } from '@/features/workspace/useMyWorkspaces';
import { CategoryDots, CategoryNav } from '@/features/categories/CategoryNav';
import { NewTaskButton } from '@/features/tasks/NewTaskButton';
import { cn } from '@/lib/cn';
import { sidebarNav } from './navItems';

const navLink =
  (collapsed: boolean) =>
  ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex h-9 items-center gap-2.5 rounded-sm text-sm font-medium outline-none transition-colors duration-150',
      'focus-visible:outline-2 focus-visible:outline-accent',
      collapsed ? 'justify-center px-0' : 'px-2.5',
      isActive ? 'bg-accent-soft text-accent-ink' : 'text-text-2 hover:bg-hover hover:text-text',
    );

const sectionLabel = 'px-2.5 text-xs font-semibold tracking-[0.06em] text-muted uppercase';

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle?: () => void }) {
  const { workspace, isOwner } = useWorkspace();
  const { profile } = useAuth();
  const { data = [] } = useMyWorkspaces();
  const base = `/w/${workspace.id}`;
  const shared = data.filter((w) => w.role !== 'owner');
  const navItems = sidebarNav.filter((item) => isOwner || !item.ownerOnly);
  const myName = profile?.display_name ?? workspace.displayName;

  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        'sticky top-0 flex h-dvh shrink-0 flex-col border-r border-border bg-sidebar transition-[width] duration-200',
        collapsed ? 'w-16' : 'w-[248px]',
      )}
    >
      <div
        className={cn(
          'flex h-14 items-center',
          collapsed ? 'justify-center' : 'justify-between px-4',
        )}
      >
        {!collapsed && (
          <span className="flex items-center gap-2">
            <img src="/favicon.svg" alt="" className="size-7" />
            <span className="font-display text-lg font-semibold">Daynest</span>
          </span>
        )}
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className="grid size-9 place-items-center rounded-sm text-muted hover:bg-hover hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-5" />
            ) : (
              <PanelLeftClose className="size-5" />
            )}
          </button>
        ) : null}
      </div>

      <div className={cn('pb-3', collapsed ? 'flex justify-center' : 'px-3')}>
        <NewTaskButton iconOnly={collapsed} className={collapsed ? undefined : 'w-full'} />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="flex flex-col gap-0.5">
          {navItems.map(({ label, to, icon: Icon }) => (
            <li key={label}>
              <NavLink
                to={to ? `${base}/${to}` : base}
                end
                className={navLink(collapsed)}
                title={collapsed ? label : undefined}
                aria-label={collapsed ? label : undefined}
              >
                <Icon aria-hidden className="size-[18px] shrink-0" />
                {!collapsed && label}
              </NavLink>
            </li>
          ))}
        </ul>

        {collapsed ? (
          <CategoryDots />
        ) : (
          <>
            <CategoryNav />

            <section className="mt-6" aria-labelledby="sidebar-shared">
              <h2 id="sidebar-shared" className={sectionLabel}>
                Shared with you
              </h2>
              {shared.length ? (
                <ul className="mt-2 flex flex-col gap-0.5">
                  {shared.map((w) => (
                    <li key={w.id}>
                      <NavLink to={`/w/${w.id}`} className={navLink(false)}>
                        <span className="truncate">{w.name}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 px-2.5 text-[13px] text-muted">
                  Workspaces people share with you will show here.
                </p>
              )}
            </section>
          </>
        )}
      </nav>

      <div className="flex flex-col gap-0.5 border-t border-border p-3">
        <NavLink
          to={`${base}/settings`}
          className={navLink(collapsed)}
          title={collapsed ? 'Settings' : undefined}
          aria-label={collapsed ? 'Settings' : undefined}
        >
          <Settings aria-hidden className="size-[18px] shrink-0" />
          {!collapsed && 'Settings'}
        </NavLink>
        <div
          className={cn(
            'flex items-center gap-2.5 py-1.5',
            collapsed ? 'justify-center' : 'px-2.5',
          )}
        >
          <Avatar name={myName} guest={workspace.kind === 'guest'} size={32} />
          {!collapsed && <span className="truncate text-sm font-medium">{myName}</span>}
        </div>
      </div>
    </aside>
  );
}
