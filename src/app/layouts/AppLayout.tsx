import { useState } from 'react';
import { Outlet } from 'react-router';
import { useBreakpoint } from '@/lib/breakpoints';
import { MobileNavigation } from './MobileNavigation';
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
        <Topbar compact />
        <main className="px-4 pt-5 pb-[calc(96px+env(safe-area-inset-bottom))]">
          <Outlet />
        </main>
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
        <Topbar />
        <main className="mx-auto w-full max-w-[1080px] px-6 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
