import { useEffect } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, useParams } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '@/app/providers/authContext';
import { JoinPage } from './JoinPage';

// ── Fakes ───────────────────────────────────────────────────────────────────
let peek: { data?: string | null; isError: boolean; refetch: () => void };
vi.mock('./usePeekShareLink', () => ({ usePeekShareLink: () => peek }));

let auth: Partial<AuthContextValue>;
vi.mock('@/app/providers/authContext', () => ({ useAuth: () => auth }));

const signInAnonymously = vi.fn();
let joinAnswer: { data: unknown; error: unknown };
const rpc = vi.fn(() => Promise.resolve(joinAnswer));
let guestRow: { display_name: string } | null;
const guestQuery = {
  select: () => guestQuery,
  eq: () => guestQuery,
  maybeSingle: () => Promise.resolve({ data: guestRow, error: null }),
};
vi.mock('@/lib/supabase', () => ({
  getSupabase: () => ({ auth: { signInAnonymously }, rpc, from: () => guestQuery }),
}));

// The bot check passes at once with token 'cap-1'.
vi.mock('./TurnstileWidget', () => ({
  TurnstileWidget: ({ onToken }: { onToken: (t: string) => void }) => {
    useEffect(() => onToken('cap-1'), [onToken]);
    return null;
  },
}));

function Workspace() {
  return <p>Workspace {useParams().workspaceId}</p>;
}

function setup() {
  const router = createMemoryRouter(
    [
      { path: '/join/:token', element: <JoinPage /> },
      { path: '/w/:workspaceId', element: <Workspace /> },
      { path: '/revoked', element: <p>Revoked</p> },
    ],
    { initialEntries: ['/join/tok-1'] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, user: userEvent.setup() };
}

const signedOut = { status: 'signedOut', user: null, isAnonymous: false, profile: null };

beforeEach(() => {
  peek = { data: "Maya's workspace", isError: false, refetch: vi.fn() };
  auth = { ...signedOut, profileLoading: false } as Partial<AuthContextValue>;
  signInAnonymously.mockReset().mockResolvedValue({ error: null });
  rpc.mockClear();
  joinAnswer = { data: 'ws-maya', error: null };
  guestRow = null;
});

describe('JoinPage', () => {
  it('a link that no longer works goes to /revoked', async () => {
    peek.data = null;
    setup();
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
  });

  it('a failed check offers Try again (not /revoked)', async () => {
    peek = { data: undefined, isError: true, refetch: vi.fn() };
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(peek.refetch).toHaveBeenCalled();
  });

  it('a new guest: name, bot check, guest sign-in, join, into the workspace', async () => {
    const { user, router } = setup();
    await user.type(await screen.findByLabelText('Display name'), 'Gus');
    await user.click(screen.getByRole('button', { name: 'Join' }));

    expect(await screen.findByText('Workspace ws-maya')).toBeInTheDocument();
    expect(signInAnonymously).toHaveBeenCalledWith({ options: { captchaToken: 'cap-1' } });
    expect(rpc).toHaveBeenCalledWith('join_workspace', {
      p_token: 'tok-1',
      p_display_name: 'Gus',
    });
    // The token is gone from the address (and from Back).
    expect(router.state.location.pathname).toBe('/w/ws-maya');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('a failed bot check or sign-in says "Please try again." and keeps the form', async () => {
    signInAnonymously.mockResolvedValue({
      error: { message: 'captcha protection: request disallowed' },
    });
    const { user } = setup();
    await user.type(await screen.findByLabelText('Display name'), 'Gus');
    await user.click(screen.getByRole('button', { name: 'Join' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please try again.');
    expect(screen.getByLabelText('Display name')).toHaveValue('Gus');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('a link replaced between the check and the join goes to /revoked', async () => {
    joinAnswer = { data: null, error: { code: 'P0002', message: 'link_invalid' } };
    const { user } = setup();
    await user.type(await screen.findByLabelText('Display name'), 'Gus');
    await user.click(screen.getByRole('button', { name: 'Join' }));
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
  });

  it('someone signed in with an account joins straight away, with their name', async () => {
    auth = {
      status: 'signedIn',
      user: { id: 'u-sam', email: 'sam@example.test' },
      isAnonymous: false,
      profile: { display_name: 'Sam Reed' },
      profileLoading: false,
    } as unknown as Partial<AuthContextValue>;
    setup();
    expect(await screen.findByText('Workspace ws-maya')).toBeInTheDocument();
    expect(screen.queryByLabelText('Display name')).toBeNull();
    expect(signInAnonymously).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith('join_workspace', {
      p_token: 'tok-1',
      p_display_name: 'Sam Reed',
    });
  });

  it('a returning guest goes straight in under their earlier name', async () => {
    auth = {
      status: 'signedIn',
      user: { id: 'u-gus' },
      isAnonymous: true,
      profile: null,
      profileLoading: false,
    } as unknown as Partial<AuthContextValue>;
    guestRow = { display_name: 'Gus' };
    setup();
    expect(await screen.findByText('Workspace ws-maya')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('join_workspace', {
      p_token: 'tok-1',
      p_display_name: 'Gus',
    });
  });

  it('links people with an account to sign in and come back here', async () => {
    setup();
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/signin?next=%2Fjoin%2Ftok-1',
    );
  });
});
