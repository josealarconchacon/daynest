import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/providers/authContext';
import type { Enums } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';

export interface MyWorkspace {
  id: string;
  name: string;
  ownerId: string;
  /** 'owner' for your own; 'editor' for one where categories were shared with you. */
  role: Enums<'member_role'>;
  kind: Enums<'member_kind'>;
  displayName: string;
}

export const myWorkspacesKey = (userId: string) => ['workspaces', 'mine', userId] as const;

/**
 * Your own workspace, then the workspaces where someone shared a category with you
 * (only while a link still works: a revoked one hides the workspace).
 */
export function useMyWorkspaces() {
  const { user } = useAuth();
  return useQuery({
    queryKey: myWorkspacesKey(user?.id ?? 'none'),
    enabled: !!user,
    queryFn: async (): Promise<MyWorkspace[]> => {
      if (!user) return [];
      const supabase = getSupabase();
      const [own, joined] = await Promise.all([
        supabase
          .from('workspace_members')
          .select('role, kind, display_name, workspace:workspaces(id, name, owner_id)')
          .eq('user_id', user.id)
          .order('joined_at'),
        supabase
          .from('category_members')
          .select('workspace_id, display_name')
          .eq('user_id', user.id)
          .order('joined_at'),
      ]);
      if (own.error) throw own.error;
      if (joined.error) throw joined.error;

      const mine: MyWorkspace[] = own.data.flatMap((row) =>
        row.workspace
          ? [
              {
                id: row.workspace.id,
                name: row.workspace.name,
                ownerId: row.workspace.owner_id,
                role: row.role,
                kind: row.kind,
                displayName: row.display_name,
              },
            ]
          : [],
      );

      // One entry per workspace, in the order you first joined it.
      const sharedIds = [...new Set(joined.data.map((r) => r.workspace_id))].filter(
        (id) => !mine.some((w) => w.id === id),
      );
      if (sharedIds.length === 0) return mine;

      // Workspaces you can no longer see (link turned off or replaced) don't come back.
      const { data: visible, error } = await supabase
        .from('workspaces')
        .select('id, name, owner_id')
        .in('id', sharedIds);
      if (error) throw error;
      const shared = sharedIds.flatMap((id) => {
        const w = visible.find((v) => v.id === id);
        const as = joined.data.find((r) => r.workspace_id === id);
        return w && as
          ? [
              {
                id: w.id,
                name: w.name,
                ownerId: w.owner_id,
                role: 'editor' as const,
                kind: 'registered' as const,
                displayName: as.display_name,
              },
            ]
          : [];
      });
      return [...mine, ...shared];
    },
  });
}
