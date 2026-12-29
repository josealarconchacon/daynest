import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/app/providers/authContext';
import {
  activityKey,
  addActivity,
  parseActivityRow,
  type ActivityPages,
} from '@/features/activity/useActivity';
import { sortCategories } from '@/features/categories/order';
import { categoriesKey, type Category } from '@/features/categories/useCategories';
import { tasksKey, type Task } from '@/features/tasks/useTasks';
import { myWorkspacesKey } from '@/features/workspace/useMyWorkspaces';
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
  const { workspaceId, isOwner } = options;
  const userId = useAuth().user?.id;
  const topicsKey = channelTopics(options).join(' ');

  useEffect(() => {
    if (!topicsKey) return;
    const supabase = getSupabase();
    let cancelled = false;
    const channels: ReturnType<typeof supabase.channel>[] = [];
    const toasts = createToastBatcher((message) => toast(message));

    function revoke(categoryId: string) {
      const name = queryClient
        .getQueryData<Category[]>(categoriesKey(workspaceId))
        ?.find((c) => c.id === categoryId)?.name;
      queryClient.setQueryData<Category[]>(categoriesKey(workspaceId), (old) =>
        old?.filter((c) => c.id !== categoryId),
      );
      queryClient.setQueryData<Task[]>(tasksKey(workspaceId), (old) =>
        old?.filter((t) => t.category_id !== categoryId),
      );
      if (userId) void queryClient.invalidateQueries({ queryKey: myWorkspacesKey(userId) });
      toast(
        name
          ? `You no longer have access to "${name}".`
          : 'You no longer have access to a category.',
      );
    }

    function handle(event: string | undefined, payload: unknown) {
      if (event === 'access_revoked') {
        const id = (payload as { category_id?: unknown } | null)?.category_id;
        if (!isOwner && typeof id === 'string') revoke(id);
        return;
      }

      const activity = parseActivity(payload, workspaceId);
      if (activity) {
        const row = parseActivityRow(payload, workspaceId);
        if (row)
          queryClient.setQueryData<ActivityPages>(activityKey(workspaceId), (old) =>
            addActivity(old, row),
          );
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

    function resync() {
      if (cancelled) return;
      void queryClient.invalidateQueries({ queryKey: tasksKey(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: categoriesKey(workspaceId) });
      void queryClient.invalidateQueries({ queryKey: activityKey(workspaceId) });
      // A link may have been turned off while we were away.
      if (!isOwner && userId)
        void queryClient.invalidateQueries({ queryKey: myWorkspacesKey(userId) });
    }

    void supabase.realtime.setAuth().then(() => {
      if (cancelled) return;
      for (const topic of topicsKey.split(' ')) {
        let dropped = false;
        const channel = supabase
          .channel(topic, { config: { private: true } })
          .on('broadcast', { event: '*' }, (message: { event?: string; payload?: unknown }) =>
            handle(message.event, message.payload),
          )
          .subscribe((status: string) => {
            if (status === 'SUBSCRIBED') {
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
  }, [queryClient, workspaceId, isOwner, topicsKey, userId]);
}
