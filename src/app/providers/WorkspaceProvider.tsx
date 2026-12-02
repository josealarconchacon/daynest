import { useEffect, useMemo, type ReactNode } from 'react';
import { Navigate, useLocation, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { getSupabase } from '@/lib/supabase';
import { useMyWorkspaces } from '@/features/workspace/useMyWorkspaces';
import { setLastView, setLastWorkspaceId } from '@/features/session/lastLocation';
import { LoadError } from '@/components';
import { AppShellSkeleton } from '../AppShellSkeleton';
import { profileQueryKey, useAuth } from './authContext';
import { WorkspaceContext, type WorkspaceContextValue } from './workspaceContext';

/**
 * validates membership for `:workspaceId`. Not a member (or the workspace doesn't exist)
 * → /404, never revealing which (§3.1).
 */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { workspaceId } = useParams();
  const { user, isAnonymous, profile } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const workspaces = useMyWorkspaces();

  const workspace = workspaces.data?.find((w) => w.id === workspaceId);

  // Remember the workspace (localStorage + profile, for other browsers) when it opens.
  useEffect(() => {
    if (!workspace) return;
    setLastWorkspaceId(workspace.id);
    if (user && !isAnonymous && profile && profile.last_workspace_id !== workspace.id) {
      void getSupabase()
        .from('profiles')
        .update({ last_workspace_id: workspace.id })
        .eq('id', user.id)
        .then(({ error }) => {
          if (!error) void queryClient.invalidateQueries({ queryKey: profileQueryKey(user.id) });
        });
    }
  }, [workspace, user, isAnonymous, profile, queryClient]);

  // "Last view" = path + search params, written on every navigation inside a workspace (§3.6).
  useEffect(() => {
    if (workspace) setLastView(workspace.id, location.pathname + location.search);
  }, [workspace, location.pathname, location.search]);

  const value = useMemo<WorkspaceContextValue | null>(
    () => (workspace ? { workspace, isOwner: workspace.role === 'owner' } : null),
    [workspace],
  );

  if (workspaces.isPending) return <AppShellSkeleton />;
  if (workspaces.isError) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <LoadError
          message="We couldn't load this workspace."
          onRetry={() => void workspaces.refetch()}
        />
      </div>
    );
  }
  if (!value) return <Navigate to="/404" replace />;
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
