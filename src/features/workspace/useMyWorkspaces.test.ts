import { createElement, type ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMyWorkspaces } from './useMyWorkspaces';

// Each table answers with what the test puts here.
let tables: Record<string, unknown[]>;
const inCalls: unknown[][] = [];
function builder(table: string) {
  const b = {
    select: () => b,
    eq: () => b,
    in: (...args: unknown[]) => {
      inCalls.push(args);
      return b;
    },
    order: () => b,
    then: (resolve: (r: { data: unknown[]; error: null }) => void) =>
      resolve({ data: tables[table] ?? [], error: null }),
  };
  return b;
}
vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ from: builder }) }));
vi.mock('@/app/providers/authContext', () => ({ useAuth: () => ({ user: { id: 'u-sam' } }) }));

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  return renderHook(() => useMyWorkspaces(), { wrapper }).result;
}

const ownRow = {
  role: 'owner',
  kind: 'registered',
  display_name: 'Sam Reed',
  workspace: { id: 'ws-sam', name: "Sam's workspace", owner_id: 'u-sam' },
};

beforeEach(() => {
  inCalls.length = 0;
  tables = { workspace_members: [ownRow], category_members: [], workspaces: [] };
});

describe('useMyWorkspaces', () => {
  it('lists your own workspace', async () => {
    const hook = setup();
    await waitFor(() => expect(hook.current.isSuccess).toBe(true));
    expect(hook.current.data).toEqual([
      {
        id: 'ws-sam',
        name: "Sam's workspace",
        ownerId: 'u-sam',
        role: 'owner',
        kind: 'registered',
        displayName: 'Sam Reed',
      },
    ]);
    expect(inCalls).toHaveLength(0); // nothing shared: no extra request
  });

  it('adds each workspace where a category was shared with you, once', async () => {
    tables.category_members = [
      { workspace_id: 'ws-maya', display_name: 'Sam Reed' },
      { workspace_id: 'ws-maya', display_name: 'Sam Reed' }, // a second category there
    ];
    tables.workspaces = [{ id: 'ws-maya', name: "Maya's workspace", owner_id: 'u-maya' }];
    const hook = setup();
    await waitFor(() => expect(hook.current.isSuccess).toBe(true));
    expect(hook.current.data?.map((w) => [w.id, w.role])).toEqual([
      ['ws-sam', 'owner'],
      ['ws-maya', 'editor'],
    ]);
    expect(inCalls).toEqual([['id', ['ws-maya']]]);
  });

  it('leaves out a workspace you can no longer see (link turned off)', async () => {
    tables.category_members = [{ workspace_id: 'ws-maya', display_name: 'Sam Reed' }];
    tables.workspaces = []; // RLS hides it once the link is revoked
    const hook = setup();
    await waitFor(() => expect(hook.current.isSuccess).toBe(true));
    expect(hook.current.data?.map((w) => w.id)).toEqual(['ws-sam']);
  });
});
