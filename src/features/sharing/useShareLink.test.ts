import { createElement, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { joinUrl, useShareLink } from './useShareLink';

// Each RPC name answers with what the test puts here.
const answers: Record<string, { data: unknown; error: unknown }> = {};
const rpc = vi.fn((name: string) => Promise.resolve(answers[name]));
vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ rpc }) }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

function setup(options?: { enabled?: boolean }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  return renderHook(() => useShareLink('cat1', options), { wrapper }).result;
}

// A fixed app URL, so the tests don't depend on .env.local (CI has none).
const APP_URL = 'https://daynest.test';
const url = (token: string) => `${APP_URL}/join/${token}`;

beforeEach(() => {
  vi.stubEnv('VITE_APP_URL', APP_URL);
  rpc.mockClear();
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
  answers.get_share_link = { data: null, error: null };
  answers.create_share_link = { data: 'tok-new', error: null };
  answers.revoke_share_link = { data: null, error: null };
});

afterEach(() => vi.unstubAllEnvs());

describe('joinUrl', () => {
  it('builds {APP_URL}/join/{token}, with or without a trailing slash', () => {
    expect(joinUrl('abc', 'https://daynest.com')).toBe('https://daynest.com/join/abc');
    expect(joinUrl('abc', 'https://daynest.com/')).toBe('https://daynest.com/join/abc');
  });

  it('uses this site’s address when VITE_APP_URL is not set', () => {
    vi.stubEnv('VITE_APP_URL', '');
    expect(joinUrl('abc')).toBe(`${window.location.origin}/join/abc`);
  });
});

describe('useShareLink', () => {
  it('is off when the workspace has no link', async () => {
    const hook = setup();
    await waitFor(() => expect(hook.current.isPending).toBe(false));
    expect(hook.current.isOn).toBe(false);
    expect(hook.current.url).toBeNull();
    expect(rpc).toHaveBeenCalledWith('get_share_link', { p_category_id: 'cat1' });
  });

  it('shows the active link as a join URL', async () => {
    answers.get_share_link = { data: 'tok-1', error: null };
    const hook = setup();
    await waitFor(() => expect(hook.current.url).toBe(url('tok-1')));
    expect(hook.current.isOn).toBe(true);
  });

  it('turning on shows the new link and says so', async () => {
    const hook = setup();
    await waitFor(() => expect(hook.current.isPending).toBe(false));
    act(() => hook.current.enable());
    await waitFor(() => expect(hook.current.url).toBe(url('tok-new')));
    expect(rpc).toHaveBeenCalledWith('create_share_link', { p_category_id: 'cat1' });
    expect(toast).toHaveBeenCalledWith('Link sharing is on');
  });

  it('replacing swaps in the new link and warns the old one stopped working', async () => {
    answers.get_share_link = { data: 'tok-1', error: null };
    const hook = setup();
    await waitFor(() => expect(hook.current.url).toBe(url('tok-1')));
    act(() => hook.current.regenerate());
    await waitFor(() => expect(hook.current.url).toBe(url('tok-new')));
    expect(toast).toHaveBeenCalledWith('New link created. The old link stopped working.');
  });

  it('turning off clears the link', async () => {
    answers.get_share_link = { data: 'tok-1', error: null };
    const hook = setup();
    await waitFor(() => expect(hook.current.isOn).toBe(true));
    act(() => hook.current.revoke());
    await waitFor(() => expect(hook.current.isOn).toBe(false));
    expect(rpc).toHaveBeenCalledWith('revoke_share_link', { p_category_id: 'cat1' });
    expect(toast).toHaveBeenCalledWith('Link revoked. People using it lost access.');
  });

  it('a refused change keeps the link and shows why', async () => {
    answers.get_share_link = { data: 'tok-1', error: null };
    answers.revoke_share_link = { data: null, error: { code: '42501', message: 'not_owner' } };
    const hook = setup();
    await waitFor(() => expect(hook.current.isOn).toBe(true));
    act(() => hook.current.revoke());
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Only the workspace owner can share this category.'),
    );
    expect(hook.current.url).toBe(url('tok-1'));
  });

  it('does not ask the server when disabled (not the owner)', () => {
    setup({ enabled: false });
    expect(rpc).not.toHaveBeenCalled();
  });
});
