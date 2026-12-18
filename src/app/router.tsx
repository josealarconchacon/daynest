import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import { AuthProvider } from './providers/AuthProvider';
import { WorkspaceProvider } from './providers/WorkspaceProvider';
import { AppLayout } from './layouts/AppLayout';
import { NotFoundPage } from './NotFoundPage';
import { PublicLayout } from './layouts/PublicLayout';
import { RedirectIfSignedIn, RequireAuth } from '@/features/auth/guards';
import { SignUpPage } from '@/features/auth/SignUpPage';
import { SignInPage } from '@/features/auth/SignInPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { AppRedirect } from '@/features/session/AppRedirect';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { EmptyViewPage } from '@/features/views/EmptyViewPage';
import { TaskViewPage } from '@/features/views/TaskViewPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { LandingPage } from '@/features/landing/LandingPage';
import { CategoryDialogsProvider } from '@/features/categories/CategoryDialogsProvider';
import { ManageCategoriesPage } from '@/features/categories/ManageCategoriesPage';
import { CategoryPage } from '@/features/categories/CategoryPage';
import { CalendarPage } from '@/features/calendar/CalendarPage';
import { JoinPage } from '@/features/sharing/JoinPage';
import { RevokedPage } from '@/features/sharing/RevokedPage';

export const router = createBrowserRouter([
  {
    // AuthProvider sits inside the router so guards and pages can navigate.
    element: (
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    ),
    children: [
      {
        element: <RedirectIfSignedIn />,
        children: [
          { path: '/', element: <LandingPage /> },
          { path: '/signup', element: <SignUpPage /> },
          { path: '/signin', element: <SignInPage /> },
          { path: '/forgot-password', element: <ForgotPasswordPage /> },
        ],
      },
      // Share links: open to everyone (no session, a guest, or signed in); the page decides.
      { path: '/join/:token', element: <JoinPage /> },
      // Recovery session from the emailed link, so it is not behind RedirectIfSignedIn.
      { path: '/reset-password', element: <ResetPasswordPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/app', element: <AppRedirect /> },
          {
            path: '/w/:workspaceId',
            element: (
              <WorkspaceProvider>
                <CategoryDialogsProvider>
                  <AppLayout />
                </CategoryDialogsProvider>
              </WorkspaceProvider>
            ),
            children: [
              { index: true, element: <DashboardPage /> },
              { path: 'today', element: <TaskViewPage view="today" /> },
              { path: 'upcoming', element: <TaskViewPage view="upcoming" /> },
              { path: 'overdue', element: <TaskViewPage view="overdue" /> },
              { path: 'completed', element: <TaskViewPage view="completed" /> },
              { path: 'all', element: <TaskViewPage view="all" /> },
              { path: 'categories', element: <ManageCategoriesPage /> },
              { path: 'c/:categoryId', element: <CategoryPage /> },
              { path: 'calendar', element: <CalendarPage /> },
              { path: 'activity', element: <EmptyViewPage view="activity" /> },
              { path: 'settings', element: <SettingsPage /> },
              { path: '*', element: <Navigate to="/404" replace /> },
            ],
          },
        ],
      },
      {
        element: <PublicLayout />,
        children: [
          // A turned-off or replaced share link (public: guests may have no session).
          { path: '/revoked', element: <RevokedPage /> },
          { path: '/404', element: <NotFoundPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
