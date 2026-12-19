import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { MyWorkspace } from './useMyWorkspaces';
import { SharedWorkspaceBanner } from './SharedWorkspaceBanner';

const own = { id: 'ws-sam', name: "Sam's workspace", role: 'owner' } as MyWorkspace;
const mayas = { id: 'ws-maya', name: "Maya's workspace", role: 'editor' } as MyWorkspace;
let list: MyWorkspace[] = [own, mayas];
vi.mock('./useMyWorkspaces', () => ({ useMyWorkspaces: () => ({ data: list }) }));

function setup(workspace: MyWorkspace, isOwner: boolean) {
  render(
    <MemoryRouter>
      <WorkspaceContext.Provider value={{ workspace, isOwner }}>
        <SharedWorkspaceBanner />
      </WorkspaceContext.Provider>
    </MemoryRouter>,
  );
}

describe('SharedWorkspaceBanner', () => {
  it('in a shared workspace: says whose it is and links back to your own', () => {
    list = [own, mayas];
    setup(mayas, false);
    const banner = screen.getByRole('region', { name: 'Shared workspace' });
    expect(banner).toHaveTextContent("You're in Maya's workspace, shared with you.");
    expect(screen.getByRole('link', { name: 'Go to your workspace' })).toHaveAttribute(
      'href',
      '/w/ws-sam',
    );
  });

  it('shows nothing in your own workspace', () => {
    setup(own, true);
    expect(screen.queryByRole('region', { name: 'Shared workspace' })).toBeNull();
  });

  it('has no link if you somehow own no workspace', () => {
    list = [mayas];
    setup(mayas, false);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
