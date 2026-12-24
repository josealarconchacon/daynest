/** What a toast needs from a workspace_activity row (sent by the database on every change). */
export interface ActivityEvent {
  actorId: string | null;
  actorName: string;
  action: string;
  title: string;
  metadata: Record<string, unknown>;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function parseActivity(payload: unknown, workspaceId: string): ActivityEvent | null {
  if (!isObject(payload) || payload.table !== 'workspace_activity') return null;
  if (payload.operation !== 'INSERT') return null;
  const r = payload.record;
  if (!isObject(r) || r.workspace_id !== workspaceId) return null;
  if (typeof r.action !== 'string' || typeof r.actor_name !== 'string') return null;
  return {
    actorId: typeof r.actor_id === 'string' ? r.actor_id : null,
    actorName: r.actor_name,
    action: r.action,
    title: typeof r.entity_title === 'string' ? r.entity_title : '',
    metadata: isObject(r.metadata) ? r.metadata : {},
  };
}

const MAX_TITLE = 60;
const quote = (text: string) =>
  `"${text.length > MAX_TITLE ? `${text.slice(0, MAX_TITLE - 1)}…` : text}"`;

/** The toast for someone else's change, or null for actions not worth a toast. */
export function activityMessage({ actorName: who, action, title, metadata }: ActivityEvent) {
  const t = quote(title);
  switch (action) {
    case 'task_created':
      return `${who} added ${t}`;
    case 'task_edited':
      return `${who} changed ${t}`;
    case 'task_completed':
      return `${who} completed ${t}`;
    case 'task_reopened':
      return `${who} reopened ${t}`;
    case 'task_deleted':
      return `${who} deleted ${t}`;
    case 'category_created':
      return `${who} created the category ${t}`;
    case 'category_renamed':
      return typeof metadata.from === 'string'
        ? `${who} renamed ${quote(metadata.from)} to ${t}`
        : `${who} renamed a category to ${t}`;
    case 'category_edited':
      return `${who} changed the category ${t}`;
    case 'category_deleted':
      return `${who} deleted the category ${t}`;
    case 'member_joined':
      return typeof metadata.category === 'string'
        ? `${who} joined ${quote(metadata.category)}`
        : `${who} joined`;
    default:
      return null;
  }
}

export interface ToastBatcher {
  push(message: string): void;
  dispose(): void;
}

export function createToastBatcher(
  show: (message: string) => void,
  { windowMs = 2000, max = 3 } = {},
): ToastBatcher {
  let shown = 0;
  let extra = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function flush() {
    if (extra > 0)
      show(extra === 1 ? '1 more change by others' : `${extra} more changes by others`);
    shown = 0;
    extra = 0;
    timer = undefined;
  }

  return {
    push(message) {
      timer ??= setTimeout(flush, windowMs);
      if (shown < max) {
        shown += 1;
        show(message);
      } else {
        extra += 1;
      }
    },
    dispose() {
      clearTimeout(timer);
      timer = undefined;
      shown = 0;
      extra = 0;
    },
  };
}
