import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { emptyTaskForm, taskFormSchema } from './schema';
import {
  TaskConflictError,
  TaskDeletedError,
  UNDO_MS,
  nextStatus,
  useDeleteTask,
  useToggleTask,
  useUpdateTask,
} from './useTaskMutations';
import { tasksKey, type Task } from './useTasks';

let result: { data: unknown; error: unknown };
const calls: { method: string; args: unknown[] }[] = [];
const chain: Record<string, (...args: unknown[]) => unknown> = {};
for (const method of ['from', 'update', 'delete', 'insert', 'eq', 'select']) {
  chain[method] = (...args) => {
    calls.push({ method, args });
    return chain;
  };
}
chain.maybeSingle = () => Promise.resolve(result);
chain.single = () => Promise.resolve(result);
chain.then = (resolve) => (resolve as (r: typeof result) => void)(result);
vi.mock('@/lib/supabase', () => ({ getSupabase: () => chain }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

const task = (patch: Partial<Task> = {}) =>
  ({
    id: 't1',
    workspace_id: 'ws1',
    title: 'Buy milk',
    status: 'pending',
    completed_at: null,
    version: 3,
    ...patch,
  }) as Task;

function setup(initial: Task) {
  return setupHook(initial, () => useToggleTask('ws1'));
}

/** Renders `useHook` with a cache holding one task. */
function setupHook<R>(initial: Task, useHook: () => R) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(tasksKey('ws1'), [initial]);
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  const { result: hook } = renderHook(useHook, { wrapper });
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

describe('useUpdateTask (§8.3.4)', () => {
  const input = taskFormSchema.parse({ ...emptyTaskForm(), title: 'Buy oat milk' });
  // Answers the update first, then the follow-up fetch.
  const answers = (...results: (typeof result)[]) => {
    const next = vi.fn();
    for (const r of results) next.mockResolvedValueOnce(r);
    chain.maybeSingle = next;
  };
  const save = async (hook: { current: ReturnType<typeof useUpdateTask> }) => {
    let caught: unknown;
    await act(() => hook.current.mutateAsync({ task: task(), input }).catch((e) => (caught = e)));
    return caught;
  };

  it('saves the form against the version the form was opened with', async () => {
    answers({ data: task({ title: 'Buy oat milk', version: 4 }), error: null });
    const { hook, cached } = setupHook(task(), () => useUpdateTask('ws1'));
    expect(await save(hook)).toBeUndefined();
    expect(calls).toContainEqual({ method: 'eq', args: ['version', 3] });
    expect(cached()).toMatchObject({ title: 'Buy oat milk', version: 4 });
  });

  it('reports a conflict with the latest saved task, and caches it', async () => {
    const latest = task({ title: 'Buy soy milk', version: 5 });
    answers({ data: null, error: null }, { data: latest, error: null });
    const { hook, cached } = setupHook(task(), () => useUpdateTask('ws1'));
    const error = await save(hook);
    expect(error).toBeInstanceOf(TaskConflictError);
    expect((error as TaskConflictError).latest).toEqual(latest);
    expect(cached()).toEqual(latest);
  });

  it('reports a deleted task and removes it from the cache', async () => {
    answers({ data: null, error: null }, { data: null, error: null });
    const { hook, cached } = setupHook(task(), () => useUpdateTask('ws1'));
    expect(await save(hook)).toBeInstanceOf(TaskDeletedError);
    expect(cached()).toBeUndefined();
  });
});

describe('useDeleteTask (§8.3.4)', () => {
  // The Undo button sonner was asked to show. Sonner's type allows any ReactNode here.
  const undoAction = () =>
    (vi.mocked(toast).mock.calls[0]?.[1] as unknown as { action: { onClick: () => void } }).action;

  it('removes the task at once, then offers Undo for 5 s', async () => {
    result = { data: null, error: null };
    const { hook, cached } = setupHook(task(), () => useDeleteTask('ws1'));
    await act(() => hook.current.mutateAsync(task()));
    expect(calls).toContainEqual({ method: 'eq', args: ['id', 't1'] });
    expect(cached()).toBeUndefined();
    expect(toast).toHaveBeenCalledWith(
      'Task deleted',
      expect.objectContaining({
        duration: UNDO_MS,
        action: expect.objectContaining({ label: 'Undo' }),
      }),
    );
  });

  it('Undo puts the same task back', async () => {
    result = { data: null, error: null };
    const { hook, cached } = setupHook(task(), () => useDeleteTask('ws1'));
    await act(() => hook.current.mutateAsync(task({ title: 'Buy milk' })));

    result = { data: task({ version: 1 }), error: null };
    await act(async () => undoAction().onClick());
    await waitFor(() => expect(cached()).toMatchObject({ id: 't1', version: 1 }));
    expect(calls).toContainEqual({
      method: 'insert',
      args: [expect.objectContaining({ id: 't1', workspace_id: 'ws1', title: 'Buy milk' })],
    });
    expect(toast).toHaveBeenCalledWith('Task restored');
  });

  it('puts the task back if the delete fails', async () => {
    result = { data: null, error: new TypeError('Failed to fetch') };
    const { hook, cached } = setupHook(task(), () => useDeleteTask('ws1'));
    await act(() => hook.current.mutateAsync(task()).catch(() => {}));
    expect(cached()).toMatchObject({ id: 't1' });
    expect(toast.error).toHaveBeenCalledWith("You're offline. That change wasn't saved.");
  });
});
