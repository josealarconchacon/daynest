import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Tables } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';
import { nextPosition, sortCategories } from './order';
import type { CategoryInput } from './schema';

export type Category = Tables<'categories'>;

/** One cache entry per workspace: every screen that shows categories shares it. */
export const categoriesKey = (workspaceId: string) => ['categories', workspaceId] as const;

/** All categories of a workspace, in display order. RLS only returns them to members. */
export function useCategories(workspaceId: string) {
  return useQuery({
    queryKey: categoriesKey(workspaceId),
    queryFn: async (): Promise<Category[]> => {
      const { data, error } = await getSupabase()
        .from('categories')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('position')
        .order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Creates a category and adds the saved row to the cache.
 * Not optimistic: the dialog waits for the server and only closes once the category exists,
 * so a duplicate name (caught by the unique index) can be shown on the form.
 */
export function useCreateCategory(workspaceId: string) {
  const queryClient = useQueryClient();
  const key = categoriesKey(workspaceId);

  return useMutation({
    mutationFn: async (input: CategoryInput): Promise<Category> => {
      const existing = queryClient.getQueryData<Category[]>(key) ?? [];
      const { data, error } = await getSupabase()
        .from('categories')
        .insert({
          // Client-generated id: later the realtime echo of this insert dedupes by id (§8.1).
          id: crypto.randomUUID(),
          workspace_id: workspaceId,
          name: input.name,
          description: input.description,
          color: input.color,
          icon: input.icon,
          position: nextPosition(existing),
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (row) => {
      queryClient.setQueryData<Category[]>(key, (old = []) =>
        sortCategories([...old.filter((c) => c.id !== row.id), row]),
      );
    },
  });
}
