import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { ShareButton } from './ShareButton';

// Stand-in that only shows whether the window is open.
vi.mock('./ShareWorkspaceDialog', () => ({
  ShareWorkspaceDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="Share window" /> : null,
}));

function setup({ isOwner = true, compact = false } = {}) {
  render(
    <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner }}>
      <ShareButton compact={compact} />
    </WorkspaceContext.Provider>,
  );
  return userEvent.setup();
}

describe('ShareButton', () => {
  it('opens the Share window', async () => {
    const user = setup();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Share' }));
    expect(screen.getByRole('dialog', { name: 'Share window' })).toBeInTheDocument();
  });

  it('is an icon on phones', async () => {
    const user = setup({ compact: true });
    const button = screen.getByRole('button', { name: 'Share' });
    expect(button).not.toHaveTextContent('Share');
    await user.click(button);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('is hidden for anyone but the owner', () => {
    setup({ isOwner: false });
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  });
});
