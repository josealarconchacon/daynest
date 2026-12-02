import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/app/providers/authContext';
import { AppShellSkeleton } from '@/app/AppShellSkeleton';
import { safeNextPath } from './safeNextPath';

/** Members-only routes. Without a session → /signin?next=<where they were going> (§3.6). */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const { status, sessionEnded } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <AppShellSkeleton />;
  if (status === 'signedOut') {
    const params = new URLSearchParams({ next: location.pathname + location.search });
    if (sessionEnded) params.set('reason', 'ended');
    return <Navigate to={`/signin?${params}`} replace />;
  }
  return children ?? <Outlet />;
}

/** Landing and auth pages: a registered user with a session goes straight to the app (§3.6). */
export function RedirectIfSignedIn({ children }: { children?: ReactNode }) {
  const { status, isAnonymous } = useAuth();
  const location = useLocation();

  if (status === 'loading') return null;
  if (status === 'signedIn' && !isAnonymous) {
    const next = safeNextPath(new URLSearchParams(location.search).get('next'));
    return <Navigate to={next} replace />;
  }
  return children ?? <Outlet />;
}
