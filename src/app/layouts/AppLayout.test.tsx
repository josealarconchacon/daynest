import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AppLayout } from './AppLayout';

vi.mock('./Sidebar', () => ({ Sidebar: () => null }));
vi.mock('./Topbar', () => ({ Topbar: () => null }));
vi.mock('./MobileNavigation', () => ({ MobileNavigation: () => null }));
vi.mock('@/features/workspace/SharedWorkspaceBanner', () => ({
  SharedWorkspaceBanner: () => <p>Shared banner</p>,
}));
vi.mock('@/lib/breakpoints', () => ({ useBreakpoint: () => 'desktop' }));
vi.mock('@/features/views/TaskViewPage', () => ({
  TaskViewPage: ({ view }: { view: string }) => <p>view: {view}</p>,
}));

function setup(url: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/w/:workspaceId',
        element: <AppLayout />,
        children: [{ path: 'all', element: <p>All tasks page</p> }],
      },
    ],
    { initialEntries: [url] },
  );
  render(<RouterProvider router={router} />);
}

describe('AppLayout search (§8.3.6)', () => {
  it('shows the current page when there is no search', () => {
    setup('/w/ws1/all');
    expect(screen.getByText('All tasks page')).toBeInTheDocument();
  });

  it('a search replaces the page with the Search view', () => {
    setup('/w/ws1/all?q=milk');
    expect(screen.getByText('view: search')).toBeInTheDocument();
    expect(screen.queryByText('All tasks page')).toBeNull();
  });

  it('a blank search keeps the page', () => {
    setup('/w/ws1/all?q=%20%20');
    expect(screen.getByText('All tasks page')).toBeInTheDocument();
  });

  it('places the offline banner', () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    setup('/w/ws1/all');
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    onLine.mockRestore();
  });

  it('places the shared-workspace banner (it hides itself in your own workspace)', () => {
    setup('/w/ws1/all');
    expect(screen.getByText('Shared banner')).toBeInTheDocument();
  });
});
