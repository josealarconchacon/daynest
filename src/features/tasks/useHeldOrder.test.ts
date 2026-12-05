import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { allTasks, type ViewTask } from './selectors';
import { HOLD_MS, orderAsBefore, useHeldOrder } from './useHeldOrder';

const task = (id: string, patch: Partial<ViewTask> = {}): ViewTask => ({
  id,
  category_id: null,
  due_date: null,
  due_time: null,
  priority: 'medium',
  status: 'pending',
  completed_at: null,
  created_at: `2026-12-01T10:00:0${id}Z`,
  updated_at: '2026-12-01T10:00:00Z',
  ...patch,
});

const ids = (tasks: ViewTask[]) => tasks.map((t) => t.id);
const done = { status: 'completed', completed_at: '2026-12-05T09:00:00Z' } as const;

describe('orderAsBefore', () => {
  // Task 1 was just completed: normally it sorts after the open task 2.
  const tasks = [task('1', done), task('2')];

  it('sorts normally when nothing is held', () => {
    expect(ids(orderAsBefore(tasks, new Map(), allTasks))).toEqual(['2', '1']);
  });

  it('keeps a held task in its old place but returns the real row', () => {
    const held = new Map([['1', { status: 'pending', completed_at: null } as const]]);
    const rows = orderAsBefore(tasks, held, allTasks);
    expect(ids(rows)).toEqual(['1', '2']);
    expect(rows[0]?.status).toBe('completed');
  });
});

describe('useHeldOrder', () => {
  afterEach(() => vi.useRealTimers());

  it(`releases a held task after ${HOLD_MS} ms`, () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useHeldOrder());
    act(() => result.current.hold(task('1')));
    expect(result.current.held.get('1')).toEqual({ status: 'pending', completed_at: null });

    act(() => vi.advanceTimersByTime(HOLD_MS - 1));
    expect(result.current.held.has('1')).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.held.has('1')).toBe(false);
  });

  it('a second hold keeps the first state and restarts the timer', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useHeldOrder());
    act(() => result.current.hold(task('1')));
    act(() => vi.advanceTimersByTime(400));
    act(() => result.current.hold(task('1', done)));
    expect(result.current.held.get('1')?.status).toBe('pending');

    act(() => vi.advanceTimersByTime(400));
    expect(result.current.held.has('1')).toBe(true);
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.held.has('1')).toBe(false);
  });
});
