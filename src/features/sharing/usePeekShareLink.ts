import { useQuery } from '@tanstack/react-query';
import { getSupabase } from '@/lib/supabase';

export interface SharedLinkInfo {
  categoryName: string;
  /** Who shared it, e.g. "Maya Lopez". */
  ownerName: string;
}

/**
 * What a share link opens: the category and who shared it, or null when the link was
 * turned off, replaced or never existed. Works without a session (§8.3.11 step 1).
 */
export function usePeekShareLink(token: string) {
  return useQuery({
    queryKey: ['peekShareLink', token],
    queryFn: async (): Promise<SharedLinkInfo | null> => {
      const { data, error } = await getSupabase().rpc('peek_share_link', { p_token: token });
      if (error) throw error;
      // Migration 0010's shape; the generated types catch up in 5S-5b.
      const row = (data as unknown as { category_name: string; owner_name: string }[])[0];
      return row ? { categoryName: row.category_name, ownerName: row.owner_name } : null;
    },
    // A link's state only changes when the owner acts; no need to refetch on focus.
    refetchOnWindowFocus: false,
  });
}
