import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { useQuickAdd } from './useQuickAdd';
import { tasksKey, type Task } from './useTasks';

// Fake Supabase: chained calls return the chain; single() answers from `answers`, in order.
const calls: { method: string; args: unknown[] }[] = [];
const single = vi.fn();
const chain: Record<string, unknown> = { single };

for (const method of ['from', 'insert', 'select', 'eq']) {
  chain[method] = (...args: unknown[]) => {
    calls.push({ method, args });
    return chain;
  };
}

vi.mock('@/lib/supabase', () => ({ getSupabase: () => chain }));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}));

const saved = (patch: Partial<Task> = {}) =>
  ({ id: 'srv', title: 'Buy milk', version: 1, ...patch }) as Task;

const offline = { data: null, error: new TypeError('Failed to fetch') };

function setup() {
  const queryClient = new QueryClient();
  queryClient.setQueryData<Task[]>(tasksKey('ws1'), []);

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  const { result } = renderHook(() => useQuickAdd('ws1'), { wrapper });
  const list = () => queryClient.getQueryData<Task[]>(tasksKey('ws1')) ?? [];

  return { result, list };
}

/** Adds a task and waits until the offline request marks it as failed. */
async function addAndFail(result: ReturnType<typeof setup>['result']) {
  single.mockResolvedValueOnce(offline);

  act(() => result.current.add('Buy milk', '2026-12-05'));

  await waitFor(() => expect(result.current.unsaved[0]?.status).toBe('failed'));
}

/** The id the hook made for the last insert. */
const insertedId = () =>
  (calls.findLast((c) => c.method === 'insert')?.args[0] as { id: string }).id;

beforeEach(() => {
  calls.length = 0;
  single.mockReset();
  vi.mocked(toast.error).mockClear();
});

describe('useQuickAdd (§8.3.3, D23)', () => {
  it('shows the row as saving at once, then moves it into the task list', async () => {
    let answer!: (r: unknown) => void;
    single.mockReturnValueOnce(new Promise((r) => (answer = r)));

    const { result, list } = setup();

    act(() => result.current.add('Buy milk', '2026-12-05'));

    await waitFor(() => expect(result.current.unsaved).toHaveLength(1));

    expect(result.current.unsaved[0]).toMatchObject({
      status: 'saving',
      task: {
        title: 'Buy milk',
        due_date: '2026-12-05',
        status: 'pending',
      },
    });

    answer({ data: saved({ id: insertedId() }), error: null });

    await waitFor(() => expect(result.current.unsaved).toHaveLength(0));
    expect(list()).toHaveLength(1);
  });

  it('keeps a failed row as "failed" and shows a toast', async () => {
    const { result, list } = setup();

    await addAndFail(result);

    expect(list()).toHaveLength(0);
    expect(toast.error).toHaveBeenCalledWith("You're offline. That change wasn't saved.");
  });

  it('Retry sends the same id again', async () => {
    const { result, list } = setup();

    await addAndFail(result);

    const firstId = insertedId();

    single.mockResolvedValueOnce({
      data: saved({ id: firstId }),
      error: null,
    });

    act(() => result.current.unsaved[0]?.retry());

    await waitFor(() => expect(list()).toHaveLength(1));

    expect(insertedId()).toBe(firstId);
    expect(result.current.unsaved).toHaveLength(0);
  });

  it('a retry whose first try already got through loads that row instead', async () => {
    const { result, list } = setup();

    await addAndFail(result);

    single.mockResolvedValueOnce({ data: null, error: { code: '23505' } }).mockResolvedValueOnce({
      data: saved({ id: insertedId() }),
      error: null,
    });

    act(() => result.current.unsaved[0]?.retry());

    await waitFor(() => expect(list()).toHaveLength(1));

    expect(calls).toContainEqual({
      method: 'eq',
      args: ['id', insertedId()],
    });
  });

  it('Discard removes the failed row', async () => {
    const { result } = setup();

    await addAndFail(result);

    act(() => result.current.unsaved[0]?.discard());

    // TanStack tells subscribers about cache changes on the next tick, hence waitFor.
    await waitFor(() => expect(result.current.unsaved).toHaveLength(0));
  });

  it('puts the task in a category when given one (workspaces shared with you)', async () => {
    single.mockResolvedValueOnce({ data: saved({ category_id: 'c1' }), error: null });
    const { result } = setup();
    act(() => result.current.add('Buy milk', '2026-12-05', 'c1'));
    await waitFor(() => expect(calls.some((c) => c.method === 'insert')).toBe(true));
    expect(calls.findLast((c) => c.method === 'insert')?.args[0]).toMatchObject({
      category_id: 'c1',
      title: 'Buy milk',
    });
  });
});
