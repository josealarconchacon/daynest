import { Navigate } from 'react-router';
import { useAuth } from '@/app/providers/authContext';
import { LoadError } from '@/components';
import { AppShellSkeleton } from '@/app/AppShellSkeleton';
import { useMyWorkspaces } from '@/features/workspace/useMyWorkspaces';
import { getLastView, getLastWorkspaceId, resolveWorkspaceId } from './lastLocation';

/** `/app` → last workspace + last view (§8.3.2, §8.3.16, D18). */
export function AppRedirect() {
  const { profile, profileLoading } = useAuth();
  const workspaces = useMyWorkspaces();

  // Registered users: wait for the profile too, since it is the second fallback.
  if (workspaces.isPending || profileLoading) return <AppShellSkeleton />;
  if (workspaces.isError) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <LoadError
          message="We couldn't load your workspace."
          onRetry={() => void workspaces.refetch()}
        />
      </div>
    );
  }

  const id = resolveWorkspaceId(
    workspaces.data,
    getLastWorkspaceId(),
    profile?.last_workspace_id ?? null,
  );
  if (!id) return <Navigate to="/404" replace />;
  return <Navigate to={getLastView(id) ?? `/w/${id}`} replace />;
}
