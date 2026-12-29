import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activityKey } from '@/features/activity/useActivity';
import { categoriesKey } from '@/features/categories/useCategories';
import { tasksKey } from '@/features/tasks/useTasks';
import { channelTopics, useWorkspaceChannel } from './useWorkspaceChannel';

type Handler = (message: { event?: string; payload?: unknown }) => void;
interface FakeChannel {
  topic: string;
  opts: unknown;
  handler?: Handler;
  status?: (status: string) => void;
}
let channels: FakeChannel[];
const removeChannel = vi.fn();
const setAuth = vi.fn(() => Promise.resolve());

const toast = vi.fn();
vi.mock('sonner', () => ({ toast: (message: string) => toast(message) }));
vi.mock('@/app/providers/authContext', () => ({ useAuth: () => ({ user: { id: 'u-me' } }) }));

vi.mock('@/lib/supabase', () => ({
  getSupabase: () => ({
    realtime: { setAuth },
    removeChannel,
    channel: (topic: string, opts: unknown) => {
      const ch: FakeChannel = { topic, opts };
      channels.push(ch);
      const api = {
        on: (_type: string, _filter: unknown, handler: Handler) => {
          ch.handler = handler;
          return api;
        },
        subscribe: (onStatus: (status: string) => void) => {
          ch.status = onStatus;
          return ch;
        },
      };
      return api;
    },
  }),
}));

const task = (id: string, version: number, extra = {}) => ({
  id,
  version,
  workspace_id: 'ws1',
  title: id,
  ...extra,
});
const cat = (id: string, position: number, version = 1) => ({
  id,
  version,
  position,
  workspace_id: 'ws1',
  created_at: '2026-12-01T10:00:00Z',
});

let client: QueryClient;
function setup(options: { isOwner: boolean; categoryIds?: string[] }) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(
    (props: { isOwner: boolean; categoryIds: string[] }) =>
      useWorkspaceChannel({ workspaceId: 'ws1', ...props }),
    { wrapper, initialProps: { categoryIds: [], ...options } },
  );
}
const send = (topic: string, payload: unknown) =>
  act(() => channels.find((c) => c.topic === topic)?.handler?.({ payload }));
const revoked = (topic: string, categoryId: string) =>
  act(() =>
    channels
      .find((c) => c.topic === topic)
      ?.handler?.({ event: 'access_revoked', payload: { category_id: categoryId } }),
  );

beforeEach(() => {
  channels = [];
  removeChannel.mockClear();
  setAuth.mockClear();
  toast.mockClear();
  client = new QueryClient();
});

describe('channelTopics', () => {
  it('the owner hears the whole workspace; a joiner only their shared categories', () => {
    expect(channelTopics({ workspaceId: 'ws1', isOwner: true, categoryIds: ['c1'] })).toEqual([
      'workspace:ws1',
    ]);
    expect(
      channelTopics({ workspaceId: 'ws1', isOwner: false, categoryIds: ['c2', 'c1'] }),
    ).toEqual(['category:c1', 'category:c2']);
  });
});

describe('useWorkspaceChannel', () => {
  it('joins private channels after setting the token, and leaves them on unmount', async () => {
    const { unmount } = setup({ isOwner: false, categoryIds: ['c1', 'c2'] });
    await waitFor(() => expect(channels).toHaveLength(2));
    expect(setAuth).toHaveBeenCalled();
    expect(channels.map((c) => c.topic)).toEqual(['category:c1', 'category:c2']);
    expect(channels[0]?.opts).toEqual({ config: { private: true } });
    unmount();
    expect(removeChannel).toHaveBeenCalledTimes(2);
  });

  it('a joiner with no shared categories joins nothing', async () => {
    setup({ isOwner: false });
    await Promise.resolve();
    expect(setAuth).not.toHaveBeenCalled();
    expect(channels).toHaveLength(0);
  });

  it('merges task changes into the cached list', async () => {
    client.setQueryData(tasksKey('ws1'), [task('a', 1), task('b', 1)]);
    setup({ isOwner: true });
    await waitFor(() => expect(channels).toHaveLength(1));

    send('workspace:ws1', { table: 'tasks', operation: 'INSERT', record: task('c', 1) });
    send('workspace:ws1', {
      table: 'tasks',
      operation: 'UPDATE',
      record: task('a', 2, { title: 'Renamed' }),
    });
    send('workspace:ws1', { table: 'tasks', operation: 'DELETE', old_record: task('b', 1) });

    expect(client.getQueryData(tasksKey('ws1'))).toEqual([
      task('a', 2, { title: 'Renamed' }),
      task('c', 1),
    ]);
  });

  it('keeps categories in display order', async () => {
    client.setQueryData(categoriesKey('ws1'), [cat('c1', 1024), cat('c2', 2048)]);
    setup({ isOwner: true });
    await waitFor(() => expect(channels).toHaveLength(1));

    send('workspace:ws1', { table: 'categories', operation: 'UPDATE', record: cat('c2', 512, 2) });

    expect(client.getQueryData(categoriesKey('ws1'))).toEqual([cat('c2', 512, 2), cat('c1', 1024)]);
  });

  it('leaves lists that are not loaded yet alone (the first load includes the change)', async () => {
    setup({ isOwner: true });
    await waitFor(() => expect(channels).toHaveLength(1));
    send('workspace:ws1', { table: 'tasks', operation: 'INSERT', record: task('c', 1) });
    expect(client.getQueryData(tasksKey('ws1'))).toBeUndefined();
  });

  it('re-joins when the shared categories change, not on every render', async () => {
    const { rerender } = setup({ isOwner: false, categoryIds: ['c1'] });
    await waitFor(() => expect(channels).toHaveLength(1));

    rerender({ isOwner: false, categoryIds: ['c1'] });
    await Promise.resolve();
    expect(channels).toHaveLength(1);

    rerender({ isOwner: false, categoryIds: ['c1', 'c2'] });
    await waitFor(() => expect(channels).toHaveLength(3));
    expect(removeChannel).toHaveBeenCalledTimes(1);
  });

  it('reloads tasks and categories when a dropped channel reconnects', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    setup({ isOwner: true });
    await waitFor(() => expect(channels).toHaveLength(1));
    const status = (s: string) => act(() => channels[0]?.status?.(s));

    status('SUBSCRIBED');
    expect(invalidate).not.toHaveBeenCalled(); // the first join needs no reload

    status('CHANNEL_ERROR');
    status('SUBSCRIBED');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: tasksKey('ws1') });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: categoriesKey('ws1') });

    invalidate.mockClear();
    status('SUBSCRIBED'); // still connected: nothing to catch up on
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('reloads when the browser comes back online, until the workspace closes', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { unmount } = setup({ isOwner: true });
    await waitFor(() => expect(channels).toHaveLength(1));

    act(() => window.dispatchEvent(new Event('online')));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: tasksKey('ws1') });

    invalidate.mockClear();
    unmount();
    window.dispatchEvent(new Event('online'));
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('toasts changes made by others, not your own', async () => {
    client.setQueryData(tasksKey('ws1'), []);
    setup({ isOwner: true });
    await waitFor(() => expect(channels).toHaveLength(1));
    const activity = (actor_id: string, action: string) => ({
      table: 'workspace_activity',
      operation: 'INSERT',
      record: {
        workspace_id: 'ws1',
        actor_id,
        actor_name: actor_id === 'u-me' ? 'Me' : 'Sam',
        action,
        entity_title: 'Buy milk',
        metadata: {},
      },
    });

    send('workspace:ws1', activity('u-sam', 'task_created'));
    send('workspace:ws1', activity('u-me', 'task_completed'));
    send('workspace:ws1', activity('u-sam', 'link_enabled')); // no toast for this action

    expect(toast.mock.calls).toEqual([['Sam added "Buy milk"']]);
    expect(client.getQueryData(tasksKey('ws1'))).toEqual([]); // activity isn't a task
  });

  it('adds new activity, yours included, to the loaded Activity list', async () => {
    client.setQueryData(activityKey('ws1'), { pages: [[]], pageParams: [null] });
    setup({ isOwner: true });
    await waitFor(() => expect(channels).toHaveLength(1));
    const record = {
      id: 7,
      workspace_id: 'ws1',
      actor_id: 'u-me',
      actor_name: 'Me',
      action: 'task_created',
      entity_title: 'Buy milk',
      metadata: {},
      created_at: '2026-12-28T10:00:00Z',
    };
    send('workspace:ws1', { table: 'workspace_activity', operation: 'INSERT', record });
    expect(client.getQueryData(activityKey('ws1'))).toEqual({
      pages: [[record]],
      pageParams: [null],
    });
    expect(toast).not.toHaveBeenCalled();
  });

  describe('when a shared link is turned off (access_revoked)', () => {
    beforeEach(() => {
      client.setQueryData(categoriesKey('ws1'), [
        { ...cat('c1', 1024), name: 'Home' },
        { ...cat('c2', 2048), name: 'Garden' },
      ]);
      client.setQueryData(tasksKey('ws1'), [
        task('a', 1, { category_id: 'c1' }),
        task('b', 1, { category_id: 'c2' }),
      ]);
    });

    it('removes the category and its tasks, says so, and re-checks the workspace list', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      setup({ isOwner: false, categoryIds: ['c1', 'c2'] });
      await waitFor(() => expect(channels).toHaveLength(2));

      revoked('category:c1', 'c1');

      expect(client.getQueryData(categoriesKey('ws1'))).toEqual([
        { ...cat('c2', 2048), name: 'Garden' },
      ]);
      expect(client.getQueryData(tasksKey('ws1'))).toEqual([task('b', 1, { category_id: 'c2' })]);
      expect(toast).toHaveBeenCalledWith('You no longer have access to "Home".');
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['workspaces', 'mine', 'u-me'] });
    });

    it('the owner ignores it (she still has access)', async () => {
      setup({ isOwner: true });
      await waitFor(() => expect(channels).toHaveLength(1));
      revoked('workspace:ws1', 'c1');
      expect(client.getQueryData(categoriesKey('ws1'))).toHaveLength(2);
      expect(toast).not.toHaveBeenCalled();
    });

    it('a joiner also re-checks the workspace list after reconnecting', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      setup({ isOwner: false, categoryIds: ['c1'] });
      await waitFor(() => expect(channels).toHaveLength(1));
      act(() => window.dispatchEvent(new Event('online')));
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['workspaces', 'mine', 'u-me'] });
    });
  });
});
