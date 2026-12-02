import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { EmptyState } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { greeting, longDate } from './greeting';

/**
 * Dashboard, first-time state. A new workspace always has zero categories and zero tasks
 * so this is the "Start organizing your day" card.
 */
export function DashboardPage() {
  const { profile } = useAuth();
  const { workspace } = useWorkspace();
  const [now] = useState(() => new Date());

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
          {greeting(now, profile?.display_name ?? workspace.displayName)}
        </h1>
        <p className="mt-1 text-text-2">{longDate(now)}</p>
      </header>
      <EmptyState
        icon={<Sparkles className="size-6" />}
        title="Start organizing your day"
        body="Create your first category to organize your everyday tasks."
      />
    </div>
  );
}
