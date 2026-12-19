import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { CategoryDialogsContext } from './categoryDialogsContext';
import { CategoryNav } from './CategoryNav';
import { ManageCategoriesPage } from './ManageCategoriesPage';

vi.mock('./useCategories', () => ({
  useCategories: () => ({
    data: [{ id: 'c1', name: 'Home', color: 'green', icon: null, description: '', position: 1 }],
    isPending: false,
    isError: false,
  }),
}));
// The owner's editable list has its own tests; here it only needs to be there.
vi.mock('./CategoryManagerList', () => ({ CategoryManagerList: () => <p>Editable list</p> }));

function setup(ui: React.ReactNode, isOwner: boolean) {
  const dialogs = { openCreate: vi.fn(), openEdit: vi.fn(), openDelete: vi.fn() };
  render(
    <MemoryRouter>
      <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner }}>
        <CategoryDialogsContext.Provider value={dialogs}>{ui}</CategoryDialogsContext.Provider>
      </WorkspaceContext.Provider>
    </MemoryRouter>,
  );
}

describe('ManageCategoriesPage', () => {
  it('the owner gets Create Category and the editable list', () => {
    setup(<ManageCategoriesPage />, true);
    expect(screen.getByRole('button', { name: 'Create Category' })).toBeInTheDocument();
    expect(screen.getByText('Editable list')).toBeInTheDocument();
  });

  it('in a workspace shared with you: the shared categories, read only', () => {
    setup(<ManageCategoriesPage />, false);
    expect(screen.queryByRole('button', { name: 'Create Category' })).toBeNull();
    expect(screen.queryByText('Editable list')).toBeNull();
    expect(screen.getByText(/These categories were shared with you/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/w/ws1/c/c1');
  });
});

describe('CategoryNav', () => {
  it('the owner gets the + button', () => {
    setup(<CategoryNav />, true);
    expect(screen.getByRole('button', { name: 'Create category' })).toBeInTheDocument();
  });

  it('in a workspace shared with you: the shared categories, no +', () => {
    setup(<CategoryNav />, false);
    expect(screen.queryByRole('button', { name: 'Create category' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });
});
