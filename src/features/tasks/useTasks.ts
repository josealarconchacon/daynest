import { useQuery } from '@tanstack/react-query';
import type { Tables } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';

export type Task = Tables<'tasks'>;
const MAX_TASKS = 2000;

/** One cache entry per workspace; every view filters it with the selectors. */
export const tasksKey = (workspaceId: string) => ['tasks', workspaceId] as const;

/**
 * All tasks of a workspace. Views, search and counts all work on this one list
 */
export function useTasks(workspaceId: string) {
  return useQuery({
    queryKey: tasksKey(workspaceId),
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await getSupabase()
        .from('tasks')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at')
        .limit(MAX_TASKS);
      if (error) throw error;
      return data;
    },
  });
}
