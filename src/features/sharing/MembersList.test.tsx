import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MembersList } from './MembersList';

let rows: unknown[];
let failed = false;
const query = {
  select: () => query,
  eq: () => query,
  order: () =>
    Promise.resolve(failed ? { data: null, error: { message: 'x' } } : { data: rows, error: null }),
};
vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ from: () => query }) }));
vi.mock('@/app/providers/authContext', () => ({ useAuth: () => ({ user: { id: 'u-maya' } }) }));

const row = (user_id: string, display_name: string, patch: Record<string, unknown> = {}) => ({
  user_id,
  display_name,
  role: 'editor',
  kind: 'guest',
  joined_at: '2026-12-05T10:00:00Z',
  link: { revoked_at: null },
  ...patch,
});

function setup() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MembersList workspaceId="ws1" linkUrl="https://daynest.test/join/tok" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  failed = false;
  rows = [row('u-maya', 'Maya Lopez', { role: 'owner', kind: 'registered', link: null })];
});

describe('MembersList', () => {
  it('lists the owner first, then who joined, with guest or account and the join date', async () => {
    rows = [
      row('u-gus', 'Gus'),
      row('u-maya', 'Maya Lopez', { role: 'owner', kind: 'registered', link: null }),
      row('u-sam', 'Sam Reed', { kind: 'registered', joined_at: '2026-12-08T10:00:00Z' }),
    ];
    setup();
    const list = await screen.findByRole('region', { name: 'People with access (3)' });
    const items = within(list)
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    // Each row starts with the avatar's initials.
    expect(items).toEqual([
      'MLMaya Lopez (you)Owner',
      'GGusGuest · joined Dec 5',
      'SRSam ReedHas an account · joined Dec 8',
    ]);
  });

  it('leaves out people whose link was turned off or replaced', async () => {
    rows = [
      row('u-maya', 'Maya Lopez', { role: 'owner', kind: 'registered', link: null }),
      row('u-gus', 'Gus', { link: { revoked_at: '2026-12-06T10:00:00Z' } }),
    ];
    setup();
    expect(
      await screen.findByRole('region', { name: 'People with access (1)' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Gus')).toBeNull();
  });

  it('says so when only the owner has access', async () => {
    setup();
    expect(await screen.findByText(/Only you so far/)).toBeInTheDocument();
  });

  it('says when the list can’t load', async () => {
    failed = true;
    setup();
    expect(await screen.findByText("We couldn't load who has access.")).toBeInTheDocument();
  });
});
