import { createElement, type ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePeekShareLink } from './usePeekShareLink';

let answer: { data: unknown; error: unknown };
const rpc = vi.fn(() => Promise.resolve(answer));
vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ rpc }) }));

function setup(token = 'tok-1') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  return renderHook(() => usePeekShareLink(token), { wrapper }).result;
}

beforeEach(() => rpc.mockClear());

describe('usePeekShareLink', () => {
  it('gives the category and who shared it for an active link', async () => {
    answer = { data: [{ category_name: 'Home', owner_name: 'Maya Lopez' }], error: null };
    const hook = setup();
    await waitFor(() =>
      expect(hook.current.data).toEqual({ categoryName: 'Home', ownerName: 'Maya Lopez' }),
    );
    expect(rpc).toHaveBeenCalledWith('peek_share_link', { p_token: 'tok-1' });
  });

  it('gives null for a link that no longer works', async () => {
    answer = { data: [], error: null };
    const hook = setup();
    await waitFor(() => expect(hook.current.isSuccess).toBe(true));
    expect(hook.current.data).toBeNull();
  });

  it('reports a failed check as an error, not as a dead link', async () => {
    answer = { data: null, error: { message: 'Failed to fetch' } };
    const hook = setup();
    await waitFor(() => expect(hook.current.isError).toBe(true));
  });
});
