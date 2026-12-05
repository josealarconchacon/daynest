import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CategoryManagerList } from './CategoryManagerList';
import { CategoryDialogsContext } from './categoryDialogsContext';
import type { Category } from './useCategories';

const mutate = vi.fn();
let breakpoint: 'mobile' | 'desktop' = 'desktop';

vi.mock('./useCategories', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./useCategories')>()),
  useReorderCategories: () => ({ mutate }),
}));
vi.mock('@/lib/breakpoints', () => ({ useBreakpoint: () => breakpoint }));

const make = (id: string, name: string, position: number): Category => ({
  id,
  workspace_id: 'ws1',
  name,
  description: '',
  color: 'teal',
  icon: null,
  position,
  version: 1,
  created_by: null,
  updated_by: null,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
});
const categories = [make('a', 'Home', 1024), make('b', 'Work', 2048), make('c', 'Gym', 3072)];

function setup() {
  const dialogs = { openCreate: vi.fn(), openEdit: vi.fn(), openDelete: vi.fn() };
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <CategoryDialogsContext.Provider value={dialogs}>
            <CategoryManagerList workspaceId="ws1" categories={categories} />
          </CategoryDialogsContext.Provider>
        ),
      },
    ],
    { initialEntries: ['/w/ws1/categories'] },
  );
  render(<RouterProvider router={router} />);
  return { user: userEvent.setup(), dialogs };
}

beforeEach(() => {
  mutate.mockReset();
  breakpoint = 'desktop';
});

describe('CategoryManagerList reorder (§8.3.8)', () => {
  it('disables moving past either end', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Move Home up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Gym down' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Work up' })).toBeEnabled();
  });

  it('moves up with one position write and announces it', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Move Work up' }));
    // Work goes above Home: one step before Home's 1024.
    expect(mutate).toHaveBeenCalledWith(
      [{ id: 'b', position: 0, baseVersion: 1 }],
      expect.anything(),
    );
    expect(screen.getByText('Moved Work to position 1 of 3')).toBeInTheDocument();
  });

  it('moves down between the next two categories', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Move Home down' }));
    // Home lands between Work (2048) and Gym (3072).
    expect(mutate).toHaveBeenCalledWith(
      [{ id: 'a', position: 2560, baseVersion: 1 }],
      expect.anything(),
    );
  });

  it('gives each row a labelled drag handle for keyboard and pointer reordering', () => {
    setup();
    const handle = screen.getByRole('button', { name: 'Reorder Work' });
    expect(handle).toHaveAttribute('aria-roledescription', 'sortable');
  });

  it('on mobile, puts the actions in a menu', async () => {
    breakpoint = 'mobile';
    const { user, dialogs } = setup();
    expect(screen.queryByRole('button', { name: 'Move Work up' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Options for Work' }));
    const menu = screen.getByRole('menu');
    await user.click(within(menu).getByRole('menuitem', { name: 'Move down' }));
    expect(mutate).toHaveBeenCalledWith(
      [{ id: 'b', position: 4096, baseVersion: 1 }],
      expect.anything(),
    );

    await user.click(screen.getByRole('button', { name: 'Options for Home' }));
    expect(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Move up' }),
    ).toHaveAttribute('data-disabled');
    await user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Edit' }));
    expect(dialogs.openEdit).toHaveBeenCalledWith('a');
  });
});
