import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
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
  /** The task as it is now on the server, when we fetched it (edits do, toggles don't). */
  readonly latest?: Task;
  constructor(latest?: Task) {
    super('task_conflict');
    this.name = 'TaskConflictError';
    this.latest = latest;
  }
}

/** Thrown when the task being saved no longer exists. */
export class TaskDeletedError extends Error {
  constructor() {
    super('task_deleted');
    this.name = 'TaskDeletedError';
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
      mergeTask(queryClient, key, row);
      toast(row.status === 'completed' ? 'Done. Nice work.' : 'Task reopened');
    },
  });
}

/**
 * Saves an edited task (§8.3.4). Not optimistic: the form waits for the server.
 * `task` is the version the form was opened with; the save only applies if it is still current.
 */
export function useUpdateTask(workspaceId: string) {
  const queryClient = useQueryClient();
  const key = tasksKey(workspaceId);

  return useMutation({
    mutationFn: async ({ task, input }: { task: Task; input: TaskInput }): Promise<Task> => {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from('tasks')
        .update(toTaskColumns(input))
        .eq('id', task.id)
        .eq('version', task.version)
        .select()
        .maybeSingle();
      if (error) throw error;
      if (data) return data;

      // No row updated: either someone saved first, or the task is gone. Fetch to see which.
      const latest = await supabase.from('tasks').select().eq('id', task.id).maybeSingle();
      if (latest.error) throw latest.error;
      if (!latest.data) throw new TaskDeletedError();
      throw new TaskConflictError(latest.data);
    },
    onSuccess: (row) => mergeTask(queryClient, key, row),
    onError: (error, { task }) => {
      // Bring the cache up to date with what the server told us.
      if (error instanceof TaskConflictError && error.latest) {
        mergeTask(queryClient, key, error.latest);
      } else if (error instanceof TaskDeletedError) {
        queryClient.setQueryData<Task[]>(key, (old) => old?.filter((t) => t.id !== task.id));
      }
    },
  });
}

/** Puts a server row into the cached list, unless the cache already has a newer version. */
// REVIEW: `key` accepts any array. Type it so only a tasks key fits.
function mergeTask(queryClient: QueryClient, key: readonly unknown[], row: Task) {
  queryClient.setQueryData<Task[]>(key, (old) =>
    old?.map((t) => (t.id === row.id && row.version >= t.version ? row : t)),
  );
}
