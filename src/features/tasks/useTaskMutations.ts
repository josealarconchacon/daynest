import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { GENERIC_ERROR, OFFLINE_ERROR, isNetworkError } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { toTaskColumns, type TaskInput } from './schema';
import { tasksKey, type Task } from './useTasks';

/**
 * Creates a task.
 */
export function useCreateTask(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: TaskInput): Promise<Task> => {
      const { data, error } = await getSupabase()
        .from('tasks')
        .insert({
          id: crypto.randomUUID(),
          workspace_id: workspaceId,
          ...toTaskColumns(input),
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (task) => {
      // Add to the cached list. If the list isn't loaded yet, leave it: it will include the task.
      queryClient.setQueryData<Task[]>(tasksKey(workspaceId), (old) =>
        old ? [...old.filter((t) => t.id !== task.id), task] : old,
      );
    },
  });
}

/** Thrown when a task changed since it was loaded (its version no longer matches). */
export class TaskConflictError extends Error {
  constructor() {
    super('task_conflict');
    this.name = 'TaskConflictError';
  }
}

/** Completed ↔ pending. Reopening always goes back to pending. */
export function nextStatus(task: Pick<Task, 'status'>): Task['status'] {
  return task.status === 'completed' ? 'pending' : 'completed';
}

/**
 * Completes or reopens a task (§8.3.5). Optimistic: the cache changes at once and is restored
 * if the save fails. The save only applies if the task still has the version the user saw (§5.6).
 */
export function useToggleTask(workspaceId: string) {
  const queryClient = useQueryClient();
  const key = tasksKey(workspaceId);

  return useMutation({
    mutationFn: async (task: Task): Promise<Task> => {
      const { data, error } = await getSupabase()
        .from('tasks')
        .update({ status: nextStatus(task) })
        .eq('id', task.id)
        .eq('version', task.version)
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new TaskConflictError();
      return data;
    },
    onMutate: async (task) => {
      // Stop refetches from overwriting the optimistic change.
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Task[]>(key);
      const status = nextStatus(task);
      queryClient.setQueryData<Task[]>(key, (old) =>
        old?.map((t) =>
          t.id === task.id
            ? {
                ...t,
                status,
                completed_at: status === 'completed' ? new Date().toISOString() : null,
              }
            : t,
        ),
      );
      return { previous };
    },
    onError: (error, _task, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      void queryClient.invalidateQueries({ queryKey: key });
      toast.error(
        error instanceof TaskConflictError
          ? 'Someone else just changed this task. Try again.'
          : isNetworkError(error)
            ? OFFLINE_ERROR
            : GENERIC_ERROR,
      );
    },
    onSuccess: (row) => {
      // The server row has the real completed_at and the new version.
      queryClient.setQueryData<Task[]>(key, (old) =>
        old?.map((t) => (t.id === row.id && row.version >= t.version ? row : t)),
      );
      toast(row.status === 'completed' ? 'Done. Nice work.' : 'Task reopened');
    },
  });
}
