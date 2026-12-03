import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Tables } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';
import { mergeCategory, removeCategory } from './cache';
import { nextPosition } from './order';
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
      queryClient.setQueryData<Category[]>(key, (old = []) => mergeCategory(old, row));
    },
  });
}

/**
 * Thrown when a save didn't apply because the category changed or vanished since it was loaded.
 * `latest` is the current saved row, or null when the category was deleted (or access was lost).
 */
export class CategoryConflictError extends Error {
  readonly latest: Category | null;
  constructor(latest: Category | null) {
    super(latest ? 'category_changed' : 'category_deleted');
    this.name = 'CategoryConflictError';
    this.latest = latest;
  }
}

export interface UpdateCategoryVars {
  id: string;
  /** The version the user started editing from. */
  baseVersion: number;
  input: CategoryInput;
}

export function useUpdateCategory(workspaceId: string) {
  const queryClient = useQueryClient();
  const key = categoriesKey(workspaceId);

  return useMutation({
    mutationFn: async ({ id, baseVersion, input }: UpdateCategoryVars): Promise<Category> => {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('categories')
        .update({
          name: input.name,
          description: input.description,
          color: input.color,
          icon: input.icon,
        })
        .eq('id', id)
        .eq('version', baseVersion)
        .select()
        .maybeSingle();
      if (error) throw error;
      if (data) return data;

      // No row updated: find out whether it changed or was deleted.
      const { data: latest, error: readError } = await supabase
        .from('categories')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (readError) throw readError;
      throw new CategoryConflictError(latest);
    },
    onSuccess: (row) => {
      queryClient.setQueryData<Category[]>(key, (old = []) => mergeCategory(old, row));
    },
    onError: (error, { id }) => {
      // Bring the cache up to date with what the server has now.
      if (!(error instanceof CategoryConflictError)) return;
      const { latest } = error;
      queryClient.setQueryData<Category[]>(key, (old = []) =>
        latest ? mergeCategory(old, latest) : removeCategory(old, id),
      );
    },
  });
}
