import { createBrowserRouter } from 'react-router';
import { PublicLayout } from './layouts/PublicLayout';
import { FoundationPage } from './FoundationPage';
import { NotFoundPage } from './NotFoundPage';

/**
 * Phase 0 routes. Later phases add (§3.1):
 * /signup /signin /forgot-password /reset-password /app /w/:workspaceId/* /join/:token /revoked
 */
export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <FoundationPage /> },
      { path: '/404', element: <NotFoundPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
