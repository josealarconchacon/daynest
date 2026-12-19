import { Link } from 'react-router';
import { Users } from 'lucide-react';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useMyWorkspaces } from './useMyWorkspaces';

/**
 * Under the top bar inside a workspace shared with you: says where you are and links
 * back to your own workspace, where everything (categories included) is yours.
 */
export function SharedWorkspaceBanner() {
  const { workspace, isOwner } = useWorkspace();
  const { data = [] } = useMyWorkspaces();
  if (isOwner) return null;
  const own = data.find((w) => w.role === 'owner');

  return (
    <div
      role="region"
      aria-label="Shared workspace"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-accent-soft px-4 py-2 text-sm text-accent-ink lg:px-6"
    >
      <Users aria-hidden className="size-4 shrink-0" />
      <p className="min-w-0 flex-1">
        You&apos;re in <span className="font-semibold">{workspace.name}</span>, shared with you.
        Only the shared categories show here.
      </p>
      {own ? (
        <Link
          to={`/w/${own.id}`}
          className="inline-flex min-h-11 items-center rounded-sm font-semibold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent lg:min-h-8"
        >
          Go to your workspace
        </Link>
      ) : null}
    </div>
  );
}
