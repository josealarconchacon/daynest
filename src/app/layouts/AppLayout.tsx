import { useState } from 'react';
import { Outlet, useSearchParams } from 'react-router';
import { TaskViewPage } from '@/features/views/TaskViewPage';
import { SharedWorkspaceBanner } from '@/features/workspace/SharedWorkspaceBanner';
import { useBreakpoint } from '@/lib/breakpoints';
import { MobileNavigation } from './MobileNavigation';
import { OfflineBanner } from './OfflineBanner';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

const SIDEBAR_KEY = 'daynest:sidebar';

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

export function AppLayout() {
  const bp = useBreakpoint();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  // A search (`?q=`) replaces the page; clearing it brings the page back (§8.3.6).
  const searching = !!useSearchParams()[0].get('q')?.trim();
  const page = searching ? <TaskViewPage view="search" /> : <Outlet />;

  function toggle() {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(SIDEBAR_KEY, c ? 'expanded' : 'collapsed');
      } catch {
        // Not persisting a UI preference is harmless.
      }
      return !c;
    });
  }

  if (bp === 'mobile') {
    return (
      <div className="min-h-dvh bg-bg">
        <div className="sticky top-0 z-30">
          <Topbar compact />
          <OfflineBanner />
        </div>
        <SharedWorkspaceBanner />
        <main className="px-4 pt-5 pb-[calc(96px+env(safe-area-inset-bottom))]">{page}</main>
        <MobileNavigation />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh bg-bg">
      <Sidebar
        collapsed={bp === 'tablet' || collapsed}
        onToggle={bp === 'desktop' ? toggle : undefined}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30">
          <Topbar />
          <OfflineBanner />
        </div>
        {/* Only inside a workspace shared with you. */}
        <SharedWorkspaceBanner />
        <main className="mx-auto w-full max-w-[1080px] px-6 py-6 lg:px-8 lg:py-8">{page}</main>
      </div>
    </div>
  );
}
