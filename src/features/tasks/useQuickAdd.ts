import { useCallback, useMemo } from 'react';
import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { IsoDate } from '@/lib/dates';
import { OFFLINE_ERROR, isNetworkError } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { tasksKey, type Task } from './useTasks';

/** What one QuickAdd sends. The id is made here so a retry reuses it (no duplicates). */
export interface QuickAddVars {
  id: string;
  title: string;
  dueDate: IsoDate;
  /** Needed in a workspace shared with you, where every task is in a shared category. */
  categoryId?: string | null;
  /** When it was typed, so the row keeps its place while saving. */
  createdAt: string;
}

/** A QuickAdd row the server doesn't have yet. */
export interface UnsavedTask {
  task: Task;
  status: 'saving' | 'failed';
  retry: () => void;
  discard: () => void;
}

const quickAddKey = (workspaceId: string) => ['quickAdd', workspaceId] as const;

/** Postgres unique_violation: a row with this id already exists. */
const DUPLICATE_KEY = '23505';

async function fetchTask(id: string): Promise<Task> {
  const { data, error } = await getSupabase().from('tasks').select().eq('id', id).single();
  if (error) throw error;
  return data;
}

/** The row to show before the server answers. Server-owned fields get placeholders. */
function draftTask(workspaceId: string, vars: QuickAddVars): Task {
  return {
    id: vars.id,
    workspace_id: workspaceId,
    category_id: vars.categoryId ?? null,
    title: vars.title,
    description: '',
    due_date: vars.dueDate,
    due_time: null,
    priority: 'medium',
    status: 'pending',
    completed_at: null,
    version: 0,
    created_by: null,
    updated_by: null,
    created_at: vars.createdAt,
    updated_at: vars.createdAt,
  };
}

export function useQuickAdd(workspaceId: string) {
  const queryClient = useQueryClient();
  const mutationKey = quickAddKey(workspaceId);

  const { mutate } = useMutation({
    mutationKey,
    // Keep failed adds until retried or discarded (the default drops them after 5 min).
    gcTime: Infinity,
    mutationFn: async (vars: QuickAddVars): Promise<Task> => {
      const { data, error } = await getSupabase()
        .from('tasks')
        .insert({
          id: vars.id,
          workspace_id: workspaceId,
          category_id: vars.categoryId ?? null,
          title: vars.title,
          due_date: vars.dueDate,
        })
        .select()
        .single();
      if (error?.code === DUPLICATE_KEY) return fetchTask(vars.id); // an earlier try got through
      if (error) throw error;
      return data;
    },
    onSuccess: (row) => {
      queryClient.setQueryData<Task[]>(tasksKey(workspaceId), (old) =>
        old ? [...old.filter((t) => t.id !== row.id), row] : old,
      );
    },
    onError: (error) => {
      toast.error(isNetworkError(error) ? OFFLINE_ERROR : "We couldn't add that task.");
    },
  });

  // Every QuickAdd still saving or failed, as plain data.
  const states = useMutationState({
    filters: { mutationKey, predicate: (m) => m.state.status !== 'success' },
    select: (m) => ({
      mutationId: m.mutationId,
      vars: m.state.variables as QuickAddVars,
      failed: m.state.status === 'error',
    }),
  });

  /** Drops one add from the mutation cache, so its row goes away. */
  const remove = useCallback(
    (mutationId: number) => {
      const cache = queryClient.getMutationCache();
      const mutation = cache.getAll().find((m) => m.mutationId === mutationId);
      if (mutation) cache.remove(mutation);
    },
    [queryClient],
  );

  const add = useCallback(
    (title: string, dueDate: IsoDate, categoryId: string | null = null) => {
      // gcTime is Infinity, so clear out finished adds; their rows are in the task list now.
      const cache = queryClient.getMutationCache();
      const done = cache.findAll({ mutationKey: quickAddKey(workspaceId), status: 'success' });
      done.forEach((m) => cache.remove(m));
      mutate({
        id: crypto.randomUUID(),
        title,
        dueDate,
        categoryId,
        createdAt: new Date().toISOString(),
      });
    },
    [queryClient, workspaceId, mutate],
  );

  const unsaved = useMemo<UnsavedTask[]>(
    () =>
      states.map(({ mutationId, vars, failed }) => ({
        task: draftTask(workspaceId, vars),
        status: failed ? 'failed' : 'saving',
        // Same vars, same id: a retry can never create a second copy.
        retry: () => {
          remove(mutationId);
          mutate(vars);
        },
        discard: () => remove(mutationId),
      })),
    [states, workspaceId, remove, mutate],
  );

  return { add, unsaved };
}
