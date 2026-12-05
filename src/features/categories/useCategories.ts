import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Tables } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';
import { mergeCategory, removeCategory } from './cache';
import { nextPosition, sortCategories, type PositionUpdate } from './order';
import type { DeleteMode } from './deleteCopy';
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
 * the dialog waits for the server and only closes once the category exists,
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
          // Client-generated id:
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

/**
 * How many tasks a category has, for the delete dialog. A count-only query (`head: true`
 * returns no rows).
 */
export function useCategoryTaskCount(categoryId: string) {
  return useQuery({
    queryKey: ['categories', 'taskCount', categoryId] as const,
    queryFn: async (): Promise<number> => {
      const { count, error } = await getSupabase()
        .from('tasks')
        .select('id', { count: 'exact', head: true })
        .eq('category_id', categoryId);
      if (error) throw error;
      return count ?? 0;
    },
    // Always ask fresh when the dialog opens: someone may have added tasks.
    staleTime: 0,
  });
}

/**
 * Deletes a category through the `delete_category`: the category and its tasks
 * change in one transaction, or not at all. Resolves to the number of tasks moved or deleted.
 */
export function useDeleteCategory(workspaceId: string) {
  const queryClient = useQueryClient();
  const key = categoriesKey(workspaceId);

  return useMutation({
    mutationFn: async ({ id, mode }: { id: string; mode: DeleteMode }): Promise<number> => {
      const { data, error } = await getSupabase().rpc('delete_category', {
        p_category_id: id,
        p_mode: mode,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_count, { id }) => {
      queryClient.setQueryData<Category[]>(key, (old = []) => removeCategory(old, id));
    },
  });
}

export function useReorderCategories(workspaceId: string) {
  const queryClient = useQueryClient();
  const key = categoriesKey(workspaceId);

  return useMutation({
    mutationFn: async (updates: PositionUpdate[]): Promise<Category[]> => {
      const supabase = getSupabase();
      const results = await Promise.all(
        updates.map(({ id, position, baseVersion }) =>
          supabase
            .from('categories')
            .update({ position })
            .eq('id', id)
            .eq('version', baseVersion)
            .select()
            .maybeSingle(),
        ),
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) throw failed.error;
      const rows = results.flatMap((r) => (r.data ? [r.data] : []));
      if (rows.length < updates.length) throw new CategoryConflictError(null);
      return rows;
    },
    onMutate: async (updates) => {
      // Stop in-flight refetches from overwriting the optimistic order.
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Category[]>(key);
      queryClient.setQueryData<Category[]>(key, (old = []) =>
        sortCategories(
          old.map((c) => {
            const u = updates.find((x) => x.id === c.id);
            return u ? { ...c, position: u.position } : c;
          }),
        ),
      );
      return { previous };
    },
    onError: (_error, _updates, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onSuccess: (rows) => {
      queryClient.setQueryData<Category[]>(key, (old = []) =>
        rows.reduce((list, row) => mergeCategory(list, row), old),
      );
    },
  });
}
