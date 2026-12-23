import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { sortCategories } from '@/features/categories/order';
import { categoriesKey, type Category } from '@/features/categories/useCategories';
import { tasksKey, type Task } from '@/features/tasks/useTasks';
import { getSupabase } from '@/lib/supabase';
import { applyRowChange, parseLiveChange } from './liveChanges';

interface ChannelOptions {
  workspaceId: string;
  isOwner: boolean;
  categoryIds: readonly string[];
}

export function channelTopics({ workspaceId, isOwner, categoryIds }: ChannelOptions): string[] {
  if (isOwner) return [`workspace:${workspaceId}`];
  return [...categoryIds].sort().map((id) => `category:${id}`);
}

export function useWorkspaceChannel(options: ChannelOptions) {
  const queryClient = useQueryClient();
  const { workspaceId } = options;
  const topicsKey = channelTopics(options).join(' ');

  useEffect(() => {
    if (!topicsKey) return;
    const supabase = getSupabase();
    let cancelled = false;
    const channels: ReturnType<typeof supabase.channel>[] = [];

    function handle(payload: unknown) {
      const live = parseLiveChange(payload, workspaceId);
      if (!live) return;
      if (live.table === 'tasks') {
        const { change } = live;
        queryClient.setQueryData<Task[]>(tasksKey(workspaceId), (old) =>
          old ? applyRowChange(old, change) : old,
        );
      } else {
        const { change } = live;
        queryClient.setQueryData<Category[]>(categoriesKey(workspaceId), (old) => {
          if (!old) return old;
          const next = applyRowChange(old, change);
          return next === old ? old : sortCategories(next);
        });
      }
    }

    // Private channels need the user's token before joining.
    void supabase.realtime.setAuth().then(() => {
      if (cancelled) return;
      for (const topic of topicsKey.split(' ')) {
        const channel = supabase
          .channel(topic, { config: { private: true } })
          .on('broadcast', { event: '*' }, (message: { payload?: unknown }) =>
            handle(message.payload),
          )
          .subscribe();
        channels.push(channel);
      }
    });

    return () => {
      cancelled = true;
      for (const channel of channels) void supabase.removeChannel(channel);
    };
  }, [queryClient, workspaceId, topicsKey]);
}
