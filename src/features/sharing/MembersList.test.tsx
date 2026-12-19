import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MembersList } from './MembersList';

let rows: unknown[];
let failed = false;
const eq = vi.fn();
const query = {
  select: () => query,
  eq: (...args: unknown[]) => {
    eq(...args);
    return query;
  },
  order: () =>
    Promise.resolve(failed ? { data: null, error: { message: 'x' } } : { data: rows, error: null }),
};
const from = vi.fn(() => query);
vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ from }) }));
vi.mock('@/app/providers/authContext', () => ({
  useAuth: () => ({ profile: { display_name: 'Maya Lopez' } }),
}));

const row = (user_id: string, display_name: string, patch: Record<string, unknown> = {}) => ({
  user_id,
  display_name,
  joined_at: '2026-12-05T10:00:00Z',
  link: { revoked_at: null },
  ...patch,
});

function setup() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MembersList categoryId="cat1" linkUrl="https://daynest.test/join/tok" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  failed = false;
  rows = [];
  from.mockClear();
  eq.mockClear();
});

describe('MembersList', () => {
  it('lists you as owner first, then who joined this category, with the date', async () => {
    rows = [
      row('u-sam', 'Sam Reed'),
      row('u-ann', 'Ann Lee', { joined_at: '2026-12-08T10:00:00Z' }),
    ];
    setup();
    const list = await screen.findByRole('region', { name: 'People with access (3)' });
    // Each row starts with the avatar's initials.
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['MLMaya Lopez (you)Owner', 'SRSam ReedJoined Dec 5', 'ALAnn LeeJoined Dec 8']);
    expect(from).toHaveBeenCalledWith('category_members');
    expect(eq).toHaveBeenCalledWith('category_id', 'cat1');
  });

  it('leaves out people whose link was turned off or replaced', async () => {
    rows = [row('u-sam', 'Sam Reed', { link: { revoked_at: '2026-12-06T10:00:00Z' } })];
    setup();
    expect(
      await screen.findByRole('region', { name: 'People with access (1)' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Sam Reed')).toBeNull();
  });

  it('says so when nobody has joined yet', async () => {
    setup();
    expect(await screen.findByText(/Only you so far/)).toBeInTheDocument();
  });

  it('says when the list can’t load', async () => {
    failed = true;
    setup();
    expect(await screen.findByText("We couldn't load who has access.")).toBeInTheDocument();
  });
});
