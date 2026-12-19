import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { ShareButton } from './ShareButton';

vi.mock('@/features/categories/useCategories', () => ({
  useCategories: () => ({ data: [{ id: 'c1', name: 'Home' }] }),
}));
// Stand-in that shows which category the window would share.
vi.mock('./ShareCategoryDialog', () => ({
  ShareCategoryDialog: ({ open, category }: { open: boolean; category: { name: string } }) =>
    open ? <div role="dialog" aria-label={`Share window for ${category.name}`} /> : null,
}));

function setup({ isOwner = true, compact = false, path = '/w/ws1/c/c1' } = {}) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner }}>
        <ShareButton compact={compact} />
      </WorkspaceContext.Provider>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

describe('ShareButton', () => {
  it('on a category page, opens the Share window for that category', async () => {
    const user = setup();
    expect(screen.queryByRole('dialog')).toBeNull();
    const button = screen.getByRole('button', { name: 'Share Home' });
    expect(button).toHaveTextContent('Share');
    await user.click(button);
    expect(screen.getByRole('dialog', { name: 'Share window for Home' })).toBeInTheDocument();
  });

  it('is an icon on phones', () => {
    setup({ compact: true });
    expect(screen.getByRole('button', { name: 'Share Home' })).not.toHaveTextContent('Share');
  });

  it('is hidden outside category pages', () => {
    setup({ path: '/w/ws1/today' });
    expect(screen.queryByRole('button', { name: /Share/ })).toBeNull();
  });

  it('is hidden for an unknown category', () => {
    setup({ path: '/w/ws1/c/nope' });
    expect(screen.queryByRole('button', { name: /Share/ })).toBeNull();
  });

  it('is hidden for anyone but the owner', () => {
    setup({ isOwner: false });
    expect(screen.queryByRole('button', { name: /Share/ })).toBeNull();
  });
});
