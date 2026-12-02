import { NavLink, useLocation } from 'react-router';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { cn } from '@/lib/cn';
import { mobileTabs } from './navItems';

/** mobile bottom tab bar: fixed, 80 px including the safe area, so Safari's toolbar never hides it. */
export function MobileNavigation() {
  const { workspace } = useWorkspace();
  const { pathname } = useLocation();
  const base = `/w/${workspace.id}`;
  const section = pathname.slice(base.length + 1).split('/')[0] ?? '';

  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-4">
        {mobileTabs.map(({ label, to, icon: Icon, matches }) => {
          const active = matches.includes(section);
          return (
            <li key={label}>
              <NavLink
                to={to ? `${base}/${to}` : base}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium outline-none',
                  'focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent',
                  active ? 'text-accent' : 'text-muted',
                )}
              >
                <Icon aria-hidden className="size-[22px]" />
                {label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
