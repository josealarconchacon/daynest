import { useQuery } from '@tanstack/react-query';
import { getSupabase } from '@/lib/supabase';

export function usePeekShareLink(token: string) {
  return useQuery({
    queryKey: ['peekShareLink', token],
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await getSupabase().rpc('peek_share_link', { p_token: token });
      if (error) throw error;
      return data[0]?.workspace_name ?? null;
    },

    refetchOnWindowFocus: false,
  });
}
