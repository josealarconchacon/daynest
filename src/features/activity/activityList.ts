import { parseISO } from 'date-fns';
import { activityMessage } from '@/features/realtime/collaboratorToasts';
import { todayLocal, type IsoDate } from '@/lib/dates';
import type { ActivityRow } from './useActivity';

/** One line of history. Your own changes start with "You". */
export function activityText(row: ActivityRow, userId: string | undefined): string {
  const who = row.actor_id !== null && row.actor_id === userId ? 'You' : row.actor_name;
  const title = row.entity_title ?? '';
  const { metadata } = row;
  const message = activityMessage({
    actorId: row.actor_id,
    actorName: who,
    action: row.action,
    title,
    metadata:
      typeof metadata === 'object' && !Array.isArray(metadata)
        ? (metadata as Record<string, unknown>)
        : {},
  });
  if (message) return message;

  // Not worth a toast, but part of the history. Old links had no category, so no title.
  const target = title ? ` for "${title}"` : '';
  switch (row.action) {
    case 'link_enabled':
      return `${who} turned on sharing${target}`;
    case 'link_regenerated':
      return `${who} replaced the share link${target}`;
    case 'link_revoked':
      return `${who} turned off sharing${target}`;
    case 'workspace_renamed':
      return title ? `${who} renamed the workspace to "${title}"` : `${who} renamed the workspace`;
    default:
      return `${who} made a change`;
  }
}

/** Groups rows (newest first) by the viewer's local day. */
export function groupByDay(rows: readonly ActivityRow[]): { day: IsoDate; rows: ActivityRow[] }[] {
  const days = new Map<IsoDate, ActivityRow[]>();
  for (const row of rows) {
    const day = todayLocal(parseISO(row.created_at));
    const group = days.get(day);
    if (group) group.push(row);
    else days.set(day, [row]);
  }
  return [...days].map(([day, group]) => ({ day, rows: group }));
}
