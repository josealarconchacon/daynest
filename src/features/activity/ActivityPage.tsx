import { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Activity, Lock } from 'lucide-react';
import { Button, EmptyState, LoadError, Skeleton } from '@/components';
import { Avatar } from '@/components/Avatar';
import { useAuth } from '@/app/providers/authContext';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { formatDay } from '@/lib/dates';
import { useToday } from '@/lib/useToday';
import { activityText, groupByDay } from './activityList';
import { useActivity } from './useActivity';

/** Who changed what in your workspace, newest first. Only the owner can read the history. */
export function ActivityPage() {
  const { workspace, isOwner } = useWorkspace();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
        Activity
      </h1>
      {isOwner ? (
        <History workspaceId={workspace.id} />
      ) : (
        <EmptyState
          icon={<Lock className="size-6" />}
          title="Only the owner can see activity"
          body="This workspace was shared with you, so its history isn't available here."
        />
      )}
    </div>
  );
}

function History({ workspaceId }: { workspaceId: string }) {
  const { user } = useAuth();
  const today = useToday();
  const activity = useActivity(workspaceId);
  const days = useMemo(() => groupByDay(activity.data?.pages.flat() ?? []), [activity.data]);

  if (activity.isPending) return <Skeleton rows={6} />;
  // A failed "Show more" or refresh keeps the rows already loaded.
  if (!activity.data) {
    return (
      <LoadError message="We couldn't load the activity." onRetry={() => void activity.refetch()} />
    );
  }
  if (days.length === 0) {
    return (
      <EmptyState
        icon={<Activity className="size-6" />}
        title="No activity yet"
        body="Changes to tasks and categories will show here."
      />
    );
  }

  return (
    <>
      {days.map(({ day, rows }) => (
        <section key={day} aria-labelledby={`activity-${day}`} className="flex flex-col gap-2">
          <h2 id={`activity-${day}`} className="text-sm font-semibold text-text-2">
            {formatDay(day, today)}
          </h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface px-4">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-3 py-3">
                <Avatar name={row.actor_name} size={32} />
                <p className="min-w-0 flex-1 text-sm break-words">{activityText(row, user?.id)}</p>
                <time dateTime={row.created_at} className="shrink-0 text-[13px] text-muted">
                  {format(parseISO(row.created_at), 'h:mm a')}
                </time>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {activity.isFetchNextPageError ? (
        <p role="alert" className="text-center text-sm text-text-2">
          We couldn't load more activity. Try again.
        </p>
      ) : null}
      {activity.hasNextPage ? (
        <Button
          variant="secondary"
          className="self-center"
          loading={activity.isFetchingNextPage}
          onClick={() => void activity.fetchNextPage()}
        >
          Show more
        </Button>
      ) : null}
    </>
  );
}
