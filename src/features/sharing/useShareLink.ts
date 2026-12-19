import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { GENERIC_ERROR, OFFLINE_ERROR, isNetworkError } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';

/** A category's active link token; null when its sharing is off. */
export const shareLinkKey = (categoryId: string) => ['shareLink', categoryId] as const;

/**
 * The address someone opens to join: `{APP_URL}/join/{token}`.
 * Falls back to this site's own address when VITE_APP_URL isn't set (e.g. in CI).
 */
export function joinUrl(
  token: string,
  appUrl: string = import.meta.env.VITE_APP_URL || window.location.origin,
): string {
  return `${appUrl.replace(/\/+$/, '')}/join/${token}`;
}

function shareErrorMessage(error: unknown): string {
  if (isNetworkError(error)) return OFFLINE_ERROR;
  const code = (error as { code?: string } | null)?.code;
  if (code === '42501') return 'Only the workspace owner can share this category.';
  return GENERIC_ERROR;
}

/**
 * A category's share link (§8.3.10, one link per category): its URL, and turn on /
 * replace / turn off. Owner only (the server checks; pass `enabled: false` for others).
 */
export function useShareLink(categoryId: string, { enabled = true } = {}) {
  const queryClient = useQueryClient();
  const key = shareLinkKey(categoryId);
  const args = { p_category_id: categoryId };

  const link = useQuery({
    queryKey: key,
    enabled,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await getSupabase().rpc('get_share_link', args);
      if (error) throw error;
      return data ?? null;
    },
  });

  // Turning on and replacing call the same RPC; they differ only in the toast.
  // The variable ('enable' | 'regenerate') is only read in onSuccess.
  const create = useMutation<string, unknown, 'enable' | 'regenerate'>({
    mutationFn: async () => {
      const { data, error } = await getSupabase().rpc('create_share_link', args);
      if (error) throw error;
      return data;
    },
    onSuccess: (token, kind) => {
      queryClient.setQueryData(key, token);
      toast(
        kind === 'enable'
          ? 'Link sharing is on'
          : 'New link created. The old link stopped working.',
      );
    },
    onError: (error) => toast.error(shareErrorMessage(error)),
  });

  const revoke = useMutation({
    mutationFn: async () => {
      const { error } = await getSupabase().rpc('revoke_share_link', args);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.setQueryData(key, null);
      toast('Link revoked. People using it lost access.');
    },
    onError: (error) => toast.error(shareErrorMessage(error)),
  });

  const token = link.data ?? null;
  return {
    /** Full join URL, or null when sharing is off. */
    url: token ? joinUrl(token) : null,
    isOn: token !== null,
    isPending: link.isPending,
    isError: link.isError,
    refetch: link.refetch,
    /** True while turning on, replacing or turning off. */
    isSaving: create.isPending || revoke.isPending,
    enable: () => create.mutate('enable'),
    regenerate: () => create.mutate('regenerate'),
    revoke: () => revoke.mutate(),
  };
}
