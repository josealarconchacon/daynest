import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { nextStatus, useToggleTask } from './useTaskMutations';
import { tasksKey, type Task } from './useTasks';

// Fake Supabase: every chained call returns the chain; maybeSingle() resolves to `result`.
let result: { data: unknown; error: unknown };
const calls: { method: string; args: unknown[] }[] = [];
const chain: Record<string, (...args: unknown[]) => unknown> = {};
for (const method of ['from', 'update', 'eq', 'select']) {
  chain[method] = (...args) => {
    calls.push({ method, args });
    return chain;
  };
}
chain.maybeSingle = () => Promise.resolve(result);
vi.mock('@/lib/supabase', () => ({ getSupabase: () => chain }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

const task = (patch: Partial<Task> = {}) =>
  ({
    id: 't1',
    title: 'Buy milk',
    status: 'pending',
    completed_at: null,
    version: 3,
    ...patch,
  }) as Task;

function setup(initial: Task) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(tasksKey('ws1'), [initial]);
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  const { result: hook } = renderHook(() => useToggleTask('ws1'), { wrapper });
  const cached = () => queryClient.getQueryData<Task[]>(tasksKey('ws1'))?.[0];
  return { hook, cached };
}

beforeEach(() => {
  calls.length = 0;
  chain.maybeSingle = () => Promise.resolve(result);
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe('nextStatus', () => {
  it('completes open tasks and reopens completed ones as pending', () => {
    expect(nextStatus({ status: 'pending' })).toBe('completed');
    expect(nextStatus({ status: 'in_progress' })).toBe('completed');
    expect(nextStatus({ status: 'completed' })).toBe('pending');
  });
});

describe('useToggleTask (§8.3.5)', () => {
  it('saves against the version the user saw', async () => {
    result = { data: task({ status: 'completed', version: 4 }), error: null };
    const { hook } = setup(task());
    await act(() => hook.current.mutateAsync(task()));
    expect(calls).toContainEqual({ method: 'update', args: [{ status: 'completed' }] });
    expect(calls).toContainEqual({ method: 'eq', args: ['version', 3] });
  });

  it('updates the cache before the server answers', async () => {
    let resolve!: (r: typeof result) => void;
    chain.maybeSingle = () => new Promise((r) => (resolve = r));
    const { hook, cached } = setup(task());

    act(() => hook.current.mutate(task()));
    await waitFor(() => expect(cached()?.status).toBe('completed'));
    expect(cached()?.completed_at).not.toBeNull();

    resolve({ data: task({ status: 'completed', version: 4 }), error: null });
    await waitFor(() => expect(cached()?.version).toBe(4));
    expect(toast).toHaveBeenCalledWith('Done. Nice work.');
  });

  it('reopens a completed task', async () => {
    result = { data: task({ status: 'pending', version: 4 }), error: null };
    const { hook, cached } = setup(
      task({ status: 'completed', completed_at: '2026-12-05T09:00:00Z' }),
    );
    await act(() => hook.current.mutateAsync(task({ status: 'completed' })));
    expect(cached()?.status).toBe('pending');
    expect(toast).toHaveBeenCalledWith('Task reopened');
  });

  it('rolls back and explains when someone else changed the task', async () => {
    result = { data: null, error: null }; // version mismatch: no row updated
    const { hook, cached } = setup(task());
    await act(() => hook.current.mutateAsync(task()).catch(() => {}));
    expect(cached()?.status).toBe('pending');
    expect(toast.error).toHaveBeenCalledWith('Someone else just changed this task. Try again.');
  });

  it('rolls back with the offline message when the network fails', async () => {
    result = { data: null, error: new TypeError('Failed to fetch') };
    const { hook, cached } = setup(task());
    await act(() => hook.current.mutateAsync(task()).catch(() => {}));
    expect(cached()?.status).toBe('pending');
    expect(toast.error).toHaveBeenCalledWith("You're offline. That change wasn't saved.");
  });
});
