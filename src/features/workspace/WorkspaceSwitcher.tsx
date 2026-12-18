import * as Menu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, Plus, Settings } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { cn } from '@/lib/cn';
import { useMyWorkspaces, type MyWorkspace } from './useMyWorkspaces';

const item =
  'flex min-h-10 cursor-pointer items-center gap-2 rounded-sm px-2.5 text-sm outline-none select-none data-[highlighted]:bg-hover data-[disabled]:cursor-default data-[disabled]:text-muted';
const label = 'px-2.5 pt-2 pb-1 text-xs font-semibold tracking-[0.06em] text-muted uppercase';

/** workspace switcher: your workspaces, shared with you, settings, disabled "New workspace". */
export function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const { workspace } = useWorkspace();
  const { data = [] } = useMyWorkspaces();
  const navigate = useNavigate();
  const owned = data.filter((w) => w.role === 'owner');
  const shared = data.filter((w) => w.role !== 'owner');

  const renderItem = (w: MyWorkspace) => (
    <Menu.Item key={w.id} className={item} onSelect={() => navigate(`/w/${w.id}`)}>
      <span className="truncate">{w.name}</span>
      {w.id === workspace.id ? (
        <Check aria-label="Current" className="ml-auto size-4 text-accent" />
      ) : null}
    </Menu.Item>
  );

  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(
          'flex min-w-0 items-center gap-1.5 rounded-sm px-2 font-display font-semibold outline-none',
          'hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent data-[state=open]:bg-hover',
          compact ? 'h-11 text-base' : 'h-9 text-[15px]',
        )}
      >
        <span className="truncate">{workspace.name}</span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[min(280px,calc(100vw-24px))] rounded-lg border border-border bg-surface p-1.5 shadow-menu"
        >
          {/* Guests own no workspace. */}
          {owned.length ? (
            <>
              <Menu.Label className={label}>Your workspaces</Menu.Label>
              {owned.map(renderItem)}
            </>
          ) : null}
          <Menu.Label className={label}>Shared with you</Menu.Label>
          {shared.length ? (
            shared.map(renderItem)
          ) : (
            <p className="px-2.5 py-2 text-sm text-muted">Nothing shared with you yet.</p>
          )}
          <Menu.Separator className="my-1.5 h-px bg-border" />
          <Menu.Item className={item} onSelect={() => navigate(`/w/${workspace.id}/settings`)}>
            <Settings aria-hidden className="size-4 text-muted" />
            Workspace settings
          </Menu.Item>
          <Menu.Item className={item} disabled>
            <Plus aria-hidden className="size-4" />
            New workspace (coming later)
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
