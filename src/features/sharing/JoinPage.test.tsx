import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, useParams } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '@/app/providers/authContext';
import type { SharedLinkInfo } from './usePeekShareLink';
import { JoinPage } from './JoinPage';

let peek: { data?: SharedLinkInfo | null; isError: boolean; refetch: () => void };
vi.mock('./usePeekShareLink', () => ({ usePeekShareLink: () => peek }));

let auth: Partial<AuthContextValue>;
vi.mock('@/app/providers/authContext', () => ({ useAuth: () => auth }));

let joinAnswer: { data: unknown; error: unknown };
const rpc = vi.fn(() => Promise.resolve(joinAnswer));
const categoryQuery = {
  select: () => categoryQuery,
  eq: () => categoryQuery,
  single: () => Promise.resolve({ data: { workspace_id: 'ws-maya' }, error: null }),
};
vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ rpc, from: () => categoryQuery }) }));

function CategoryScreen() {
  const { workspaceId, categoryId } = useParams();
  return (
    <p>
      Category {categoryId} in {workspaceId}
    </p>
  );
}

function setup() {
  const router = createMemoryRouter(
    [
      { path: '/join/:token', element: <JoinPage /> },
      { path: '/w/:workspaceId/c/:categoryId', element: <CategoryScreen /> },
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

const signedOut = { status: 'signedOut', isAnonymous: false } as Partial<AuthContextValue>;
const signedIn = { status: 'signedIn', isAnonymous: false } as Partial<AuthContextValue>;

beforeEach(() => {
  peek = {
    data: { categoryName: 'Home', ownerName: 'Maya Lopez' },
    isError: false,
    refetch: vi.fn(),
  };
  auth = signedOut;
  rpc.mockClear();
  joinAnswer = { data: 'c1', error: null };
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

  it('signed out: says who shared what, and offers Create account or Sign in, both back here', async () => {
    setup();
    expect(
      await screen.findByRole('heading', { name: 'Maya Lopez shared Home with you' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute(
      'href',
      '/signup?next=%2Fjoin%2Ftok-1',
    );
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/signin?next=%2Fjoin%2Ftok-1',
    );
    expect(rpc).not.toHaveBeenCalled();
  });

  it('a guest (anonymous) session also needs an account', async () => {
    auth = { status: 'signedIn', isAnonymous: true } as Partial<AuthContextValue>;
    setup();
    expect(await screen.findByRole('link', { name: 'Create account' })).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('signed in: joins and opens the category in the owner’s workspace, replacing the URL', async () => {
    auth = signedIn;
    const { router } = setup();
    expect(await screen.findByText('Category c1 in ws-maya')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('join_category', { p_token: 'tok-1' });
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('a link replaced just before joining goes to /revoked', async () => {
    auth = signedIn;
    joinAnswer = { data: null, error: { code: 'P0002', message: 'link_invalid' } };
    setup();
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
  });

  it('a failed join offers Try again, which joins again', async () => {
    auth = signedIn;
    joinAnswer = { data: null, error: { message: 'boom' } };
    const { user } = setup();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(rpc).toHaveBeenCalledTimes(2);
  });
});
