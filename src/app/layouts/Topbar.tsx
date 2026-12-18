import { Link } from 'react-router';
import { Avatar } from '@/components/Avatar';
import { useAuth } from '@/app/providers/authContext';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { ShareButton } from '@/features/sharing/ShareButton';
import { SearchBox } from '@/features/tasks/SearchBox';
import { WorkspaceSwitcher } from '@/features/workspace/WorkspaceSwitcher';
import { cn } from '@/lib/cn';

export function Topbar({ compact = false }: { compact?: boolean }) {
  const { workspace } = useWorkspace();
  const { profile } = useAuth();
  const myName = profile?.display_name ?? workspace.displayName;

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-surface/95 backdrop-blur',
        compact ? 'h-14 px-2 pt-[env(safe-area-inset-top)]' : 'h-14 px-4 lg:px-6',
      )}
    >
      {compact && <img src="/favicon.svg" alt="" className="ml-2 size-7 shrink-0" />}
      <WorkspaceSwitcher compact={compact} />
      {compact ? null : (
        <div className="flex flex-1 justify-center">
          <SearchBox />
        </div>
      )}
      <div className="ml-auto flex items-center gap-2">
        {/* Phones: icon that opens a bar over the whole top bar. */}
        {compact ? <SearchBox compact /> : null}
        {/* Owner only (it hides itself for guests and other members). */}
        <ShareButton compact={compact} />
        <Link
          to={`/w/${workspace.id}/settings`}
          aria-label="Your settings"
          className={cn(
            'grid place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            compact ? 'size-11' : 'size-9',
          )}
        >
          <Avatar name={myName} guest={workspace.kind === 'guest'} size={32} />
        </Link>
      </div>
    </header>
  );
}
