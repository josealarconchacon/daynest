import { useEffect, useMemo, type ReactNode } from 'react';
import { Navigate, useLocation, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSupabase } from '@/lib/supabase';
import { useMyWorkspaces } from '@/features/workspace/useMyWorkspaces';
import { useCategories } from '@/features/categories/useCategories';
import { useWorkspaceChannel } from '@/features/realtime/useWorkspaceChannel';
import { setLastView, setLastWorkspaceId } from '@/features/session/lastLocation';
import { LoadError } from '@/components';
import { AppShellSkeleton } from '../AppShellSkeleton';
import { profileQueryKey, useAuth } from './authContext';
import { WorkspaceContext, useWorkspace, type WorkspaceContextValue } from './workspaceContext';

/**
 * Validates access to `:workspaceId`: your own workspace, or one where a category was
 * shared with you. Someone whose shared link was turned off or replaced → /revoked (§3.4);
 * anyone else without access (or a workspace that doesn't exist) → /404.
 */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { workspaceId } = useParams();
  const { user, isAnonymous, profile } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const workspaces = useMyWorkspaces();

  const workspace = workspaces.data?.find((w) => w.id === workspaceId);
  const { refetch } = workspaces;

  // No access: did they join a category here before? Then their link stopped working.
  const hadSharedAccess = useQuery({
    queryKey: ['hadSharedAccess', workspaceId, user?.id],
    enabled: workspaces.isSuccess && !workspace && !!user && !!workspaceId,
    queryFn: async () => {
      const { count, error } = await getSupabase()
        .from('category_members')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId ?? '')
        .eq('user_id', user?.id ?? '');
      if (error) throw error;
      return (count ?? 0) > 0;
    },
  });

  // A save refused for lack of access (42501) usually means the link was revoked:
  // re-check membership, so this page routes away instead of failing quietly.
  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type !== 'error') return;
        if ((event.action.error as { code?: string } | null)?.code === '42501') void refetch();
      }),
    [queryClient, refetch],
  );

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

  // "Last view" = path + search params, written on every navigation inside a workspace.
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
  if (!value) {
    if (isAnonymous) return <Navigate to="/revoked" replace />;
    if (hadSharedAccess.isPending) return <AppShellSkeleton />;
    return <Navigate to={hadSharedAccess.data ? '/revoked' : '/404'} replace />;
  }
  return (
    <WorkspaceContext.Provider value={value}>
      <LiveSync />
      {children}
    </WorkspaceContext.Provider>
  );
}

/** Live updates for the open workspace. A joiner listens to each category shared with them. */
function LiveSync() {
  const { workspace, isOwner } = useWorkspace();
  const categories = useCategories(workspace.id);
  const categoryIds = useMemo(() => categories.data?.map((c) => c.id) ?? [], [categories.data]);
  useWorkspaceChannel({ workspaceId: workspace.id, isOwner, categoryIds });
  return null;
}
