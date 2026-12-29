import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';
import type { Tables } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';

export type ActivityRow = Tables<'workspace_activity'>;
export type ActivityPages = InfiniteData<ActivityRow[], number | null>;

export const ACTIVITY_PAGE_SIZE = 50;

export const activityKey = (workspaceId: string) => ['activity', workspaceId] as const;

/** A workspace's history, newest first, one page at a time. RLS only returns it to the owner. */
export function useActivity(workspaceId: string) {
  return useInfiniteQuery({
    queryKey: activityKey(workspaceId),
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam }): Promise<ActivityRow[]> => {
      let query = getSupabase()
        .from('workspace_activity')
        .select('*')
        .eq('workspace_id', workspaceId);
      // Continue below the last id, so rows added meanwhile don't shift the pages.
      if (pageParam !== null) query = query.lt('id', pageParam);
      const { data, error } = await query
        .order('id', { ascending: false })
        .limit(ACTIVITY_PAGE_SIZE);
      if (error) throw error;
      return data;
    },
    getNextPageParam: (last) =>
      last.length < ACTIVITY_PAGE_SIZE ? undefined : (last[last.length - 1]?.id ?? undefined),
  });
}

/** The full row in a live message, or null when it isn't a new activity of this workspace. */
export function parseActivityRow(payload: unknown, workspaceId: string): ActivityRow | null {
  const p = payload as { table?: unknown; operation?: unknown; record?: unknown } | null;
  if (p?.table !== 'workspace_activity' || p.operation !== 'INSERT') return null;
  const row = p.record as Partial<ActivityRow> | null | undefined;
  if (
    row?.workspace_id !== workspaceId ||
    typeof row.id !== 'number' ||
    typeof row.action !== 'string' ||
    typeof row.actor_name !== 'string' ||
    typeof row.created_at !== 'string'
  )
    return null;
  return row as ActivityRow;
}

/** Adds a live row to the first page, unless it is already loaded. */
export function addActivity(
  data: ActivityPages | undefined,
  row: ActivityRow,
): ActivityPages | undefined {
  if (!data || data.pages.some((page) => page.some((r) => r.id === row.id))) return data;
  const [first = [], ...rest] = data.pages;
  return { ...data, pages: [[row, ...first].sort((a, b) => b.id - a.id), ...rest] };
}
