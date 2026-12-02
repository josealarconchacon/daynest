import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/providers/authContext';
import type { Enums } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';

export interface MyWorkspace {
  id: string;
  name: string;
  ownerId: string;
  role: Enums<'member_role'>;
  kind: Enums<'member_kind'>;
  displayName: string;
}

export const myWorkspacesKey = (userId: string) => ['workspaces', 'mine', userId] as const;

export function useMyWorkspaces() {
  const { user } = useAuth();
  return useQuery({
    queryKey: myWorkspacesKey(user?.id ?? 'none'),
    enabled: !!user,
    queryFn: async (): Promise<MyWorkspace[]> => {
      if (!user) return [];
      const { data, error } = await getSupabase()
        .from('workspace_members')
        .select('role, kind, display_name, workspace:workspaces(id, name, owner_id)')
        .eq('user_id', user.id)
        .order('joined_at');
      if (error) throw error;
      return data.flatMap((row) =>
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
    },
  });
}
