import { useMutation, useQueryClient } from '@tanstack/react-query';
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
