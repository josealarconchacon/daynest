import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useTaskFilters } from './useTaskFilters';

function setup(url = '/w/ws1/today') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  // Read the URL next to the hook, to check what it writes.
  return renderHook(() => ({ filters: useTaskFilters(), search: useLocation().search }), {
    wrapper,
  });
}

describe('useTaskFilters', () => {
  it('reads priority and sort from the URL', () => {
    const { result } = setup('/w/ws1/today?priority=low&sort=due');
    expect(result.current.filters.priority).toBe('low');
    expect(result.current.filters.sort).toBe('due');
  });

  it('writes changes to the URL and keeps other params', () => {
    const { result } = setup('/w/ws1/today?q=milk');
    act(() => result.current.filters.setPriority('high'));
    act(() => result.current.filters.setSort('newest'));
    expect(result.current.search).toBe('?q=milk&priority=high&sort=newest');
  });

  it('clearing a value removes it from the URL', () => {
    const { result } = setup('/w/ws1/today?priority=high&sort=due');
    act(() => result.current.filters.setPriority(null));
    expect(result.current.search).toBe('?sort=due');
    expect(result.current.filters.priority).toBeNull();
  });
});
