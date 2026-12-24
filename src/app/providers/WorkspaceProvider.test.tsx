import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRedirect } from '@/features/session/AppRedirect';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { WorkspaceProvider } from './WorkspaceProvider';

let workspaces: {
  data?: MyWorkspace[];
  isPending: boolean;
  isSuccess: boolean;
  isError: boolean;
  refetch: () => void;
};
vi.mock('@/features/workspace/useMyWorkspaces', () => ({ useMyWorkspaces: () => workspaces }));

let auth: { user: { id: string }; isAnonymous: boolean; profile: null; profileLoading: boolean };
vi.mock('./authContext', () => ({
  useAuth: () => auth,
  profileQueryKey: (id: string) => ['profile', id],
}));
// How many category memberships the user had in the workspace (0 = never joined one).
let pastJoins = 0;
const countQuery = {
  select: () => countQuery,
  eq: () => countQuery,
  then: (resolve: (r: { count: number; error: null }) => void) =>
    resolve({ count: pastJoins, error: null }),
};
// Live updates: record what the provider asks for.
const useWorkspaceChannel = vi.fn();
vi.mock('@/features/realtime/useWorkspaceChannel', () => ({
  useWorkspaceChannel: (opts: unknown) => useWorkspaceChannel(opts),
}));
let sharedCategories: { id: string }[] = [];
vi.mock('@/features/categories/useCategories', () => ({
  useCategories: () => ({ data: sharedCategories }),
}));
vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ from: () => countQuery }) }));
vi.mock('@/features/session/lastLocation', () => ({
  setLastView: vi.fn(),
  setLastWorkspaceId: vi.fn(),
  getLastView: () => null,
  getLastWorkspaceId: () => null,
  resolveWorkspaceId: (list: MyWorkspace[]) => list[0]?.id ?? null,
}));

const mayas = {
  id: 'ws-maya',
  name: "Maya's workspace",
  ownerId: 'u-maya',
  role: 'editor',
  kind: 'guest',
  displayName: 'Gus',
} as MyWorkspace;

/** A save that the server refuses for lack of access. */
function RefusedSave() {
  const save = useMutation({
    mutationFn: () =>
      Promise.reject({ code: '42501', message: 'new row violates row-level security' }),
  });
  return (
    <button type="button" onClick={() => save.mutate()}>
      Save
    </button>
  );
}

function setup(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/app', element: <AppRedirect /> },
      {
        path: '/w/:workspaceId',
        element: (
          <WorkspaceProvider>
            <p>Inside</p>
            <RefusedSave />
          </WorkspaceProvider>
        ),
      },
      { path: '/revoked', element: <p>Revoked</p> },
      { path: '/404', element: <p>Not found</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const guest = () => ({
  user: { id: 'u-gus' },
  isAnonymous: true,
  profile: null,
  profileLoading: false,
});
const registered = () => ({ ...guest(), user: { id: 'u-sam' }, isAnonymous: false });

beforeEach(() => {
  workspaces = {
    data: [mayas],
    isPending: false,
    isSuccess: true,
    isError: false,
    refetch: vi.fn(),
  };
  auth = guest();
  pastJoins = 0;
  sharedCategories = [];
  useWorkspaceChannel.mockClear();
});

describe('WorkspaceProvider', () => {
  it('a member gets in', () => {
    setup('/w/ws-maya');
    expect(screen.getByText('Inside')).toBeInTheDocument();
  });

  it('a guest who is no longer a member goes to /revoked', async () => {
    workspaces.data = [];
    setup('/w/ws-maya');
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
  });

  it('a registered user who isn’t a member gets the 404', async () => {
    auth = registered();
    workspaces.data = [];
    setup('/w/ws-maya');
    expect(await screen.findByText('Not found')).toBeInTheDocument();
  });

  it('someone a category was shared with gets in', () => {
    auth = registered();
    setup('/w/ws-maya');
    expect(screen.getByText('Inside')).toBeInTheDocument();
  });

  it('someone whose shared link stopped working goes to /revoked', async () => {
    auth = registered();
    workspaces.data = []; // the workspace is hidden once the link is revoked
    pastJoins = 1;
    setup('/w/ws-maya');
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
  });

  it('turns on live updates for the open workspace and its shared categories', () => {
    auth = registered();
    sharedCategories = [{ id: 'c-home' }];
    setup('/w/ws-maya');
    expect(useWorkspaceChannel).toHaveBeenLastCalledWith({
      workspaceId: 'ws-maya',
      isOwner: false,
      categoryIds: ['c-home'],
    });
  });

  it('no live updates while access is being checked or refused', async () => {
    auth = registered();
    workspaces.data = [];
    setup('/w/ws-maya');
    await screen.findByText('Not found');
    expect(useWorkspaceChannel).not.toHaveBeenCalled();
  });

  it('a save refused for lack of access re-checks membership', async () => {
    setup('/w/ws-maya');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(workspaces.refetch).toHaveBeenCalled());
  });
});

describe('AppRedirect', () => {
  it('a guest with no workspace left goes to /revoked', async () => {
    workspaces.data = [];
    setup('/app');
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
  });

  it('a registered user with no workspace gets the 404', async () => {
    auth = registered();
    workspaces.data = [];
    setup('/app');
    expect(await screen.findByText('Not found')).toBeInTheDocument();
  });
});
