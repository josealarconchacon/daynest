import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/app/providers/authContext';
import { sortCategories } from '@/features/categories/order';
import { categoriesKey, type Category } from '@/features/categories/useCategories';
import { tasksKey, type Task } from '@/features/tasks/useTasks';
import { getSupabase } from '@/lib/supabase';
import { activityMessage, createToastBatcher, parseActivity } from './collaboratorToasts';
import { applyRowChange, parseLiveChange } from './liveChanges';

const DROPPED = new Set(['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED']);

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
  const userId = useAuth().user?.id;
  const topicsKey = channelTopics(options).join(' ');

  useEffect(() => {
    if (!topicsKey) return;
    const supabase = getSupabase();
    let cancelled = false;
    const channels: ReturnType<typeof supabase.channel>[] = [];
    const toasts = createToastBatcher((message) => toast(message));

    function handle(payload: unknown) {
      // Someone else's change: a short toast (never for your own).
      const activity = parseActivity(payload, workspaceId);
      if (activity) {
        const message = activity.actorId !== userId ? activityMessage(activity) : null;
        if (message) toasts.push(message);
        return;
      }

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

    // Changes may have been missed while disconnected: load everything again.
    function resync() {
      if (cancelled) return;
      void queryClient.invalidateQueries({ queryKey: tasksKey(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: categoriesKey(workspaceId) });
    }

    // Private channels need the user's token before joining.
    void supabase.realtime.setAuth().then(() => {
      if (cancelled) return;
      for (const topic of topicsKey.split(' ')) {
        let dropped = false;
        const channel = supabase
          .channel(topic, { config: { private: true } })
          .on('broadcast', { event: '*' }, (message: { payload?: unknown }) =>
            handle(message.payload),
          )
          .subscribe((status: string) => {
            if (status === 'SUBSCRIBED') {
              // Back after a drop (not the first join).
              if (dropped) resync();
              dropped = false;
            } else if (DROPPED.has(status)) {
              dropped = true;
            }
          });
        channels.push(channel);
      }
    });

    window.addEventListener('online', resync);
    return () => {
      cancelled = true;
      toasts.dispose();
      window.removeEventListener('online', resync);
      for (const channel of channels) void supabase.removeChannel(channel);
    };
  }, [queryClient, workspaceId, topicsKey, userId]);
}
