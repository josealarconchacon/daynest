import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { msUntilMidnight, useToday } from './useToday';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 5, 23, 59, 30)); // Dec 5, 11:59:30 PM local
});
afterEach(() => vi.useRealTimers());

describe('msUntilMidnight', () => {
  it('counts to the next local midnight', () => {
    expect(msUntilMidnight(new Date(2026, 11, 5, 23, 59, 30))).toBe(30_000);
    expect(msUntilMidnight(new Date(2026, 11, 5, 0, 0, 0))).toBe(24 * 60 * 60 * 1000);
  });
});

describe('useToday', () => {
  it('rolls over at local midnight, every night', () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe('2026-12-05');

    act(() => vi.advanceTimersByTime(29_000));
    expect(result.current).toBe('2026-12-05'); // not yet

    act(() => vi.advanceTimersByTime(2_000));
    expect(result.current).toBe('2026-12-06');

    act(() => vi.advanceTimersByTime(24 * 60 * 60 * 1000));
    expect(result.current).toBe('2026-12-07');
  });

  it('catches up when the tab is shown again (timers can run late after sleep)', () => {
    const { result } = renderHook(() => useToday());
    // The clock moves on without the timer firing, like a laptop waking up.
    vi.setSystemTime(new Date(2026, 11, 7, 8, 0));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current).toBe('2026-12-07');
  });

  it('stops its timer on unmount', () => {
    const { unmount } = renderHook(() => useToday());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
