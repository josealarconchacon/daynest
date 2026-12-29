import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { ActivityPage } from './ActivityPage';

const limit = vi.fn();
const lt = vi.fn();
vi.mock('@/app/providers/authContext', () => ({ useAuth: () => ({ user: { id: 'u-me' } }) }));
vi.mock('@/lib/useToday', () => ({ useToday: () => '2026-12-28' }));
vi.mock('@/lib/supabase', () => ({
  getSupabase: () => {
    const q = {
      from: () => q,
      select: () => q,
      eq: () => q,
      order: () => q,
      lt: (column: string, value: number) => {
        lt(column, value);
        return q;
      },
      limit: (n: number) => limit(n) as unknown,
    };
    return q;
  },
}));

const row = (id: number, extra = {}) => ({
  id,
  workspace_id: 'ws1',
  actor_id: 'u-sam',
  actor_name: 'Sam',
  action: 'task_created',
  entity_type: 'task',
  entity_id: null,
  entity_title: `Task ${id}`,
  metadata: {},
  created_at: '2026-12-28T15:30:00',
  ...extra,
});
const ok = (data: unknown[]) => ({ data, error: null });
const failed = { data: null, error: new Error('boom') };

function setup(isOwner = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner }}>
        <ActivityPage />
      </WorkspaceContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  limit.mockReset();
  lt.mockReset();
});

describe('ActivityPage', () => {
  it('shows who did what and when, by day', async () => {
    limit.mockResolvedValue(
      ok([
        row(2, { actor_id: 'u-me', actor_name: 'Me' }),
        row(1, { created_at: '2026-12-27T09:05:00' }),
      ]),
    );
    setup();
    expect(await screen.findByText('You added "Task 2"')).toBeInTheDocument();
    expect(screen.getByText('Sam added "Task 1"')).toBeInTheDocument();
    expect(screen.getByText('3:30 PM')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Today',
      'Yesterday',
    ]);
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('Show more continues after the last row; a failure keeps the list', async () => {
    const first = Array.from({ length: 50 }, (_, i) => row(100 - i));
    limit
      .mockResolvedValueOnce(ok(first))
      .mockResolvedValueOnce(failed)
      .mockResolvedValueOnce(ok([row(50)]));
    setup();
    const more = await screen.findByRole('button', { name: 'Show more' });

    await userEvent.click(more);
    expect(await screen.findByRole('alert')).toHaveTextContent("couldn't load more");
    expect(screen.getByText('Sam added "Task 100"')).toBeInTheDocument();

    await userEvent.click(more);
    expect(await screen.findByText('Sam added "Task 50"')).toBeInTheDocument();
    expect(lt).toHaveBeenLastCalledWith('id', 51);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull());
  });

  it('says so when there is no activity', async () => {
    limit.mockResolvedValue(ok([]));
    setup();
    expect(await screen.findByText('No activity yet')).toBeInTheDocument();
  });

  it('a failed load can be tried again', async () => {
    limit.mockResolvedValueOnce(failed).mockResolvedValueOnce(ok([row(1)]));
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Sam added "Task 1"')).toBeInTheDocument();
  });

  it('in a workspace shared with you: explains, and loads nothing', () => {
    setup(false);
    expect(screen.getByText('Only the owner can see activity')).toBeInTheDocument();
    expect(limit).not.toHaveBeenCalled();
  });
});
