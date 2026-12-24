import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  activityMessage,
  createToastBatcher,
  parseActivity,
  type ActivityEvent,
} from './collaboratorToasts';

const event = (action: string, extra: Partial<ActivityEvent> = {}): ActivityEvent => ({
  actorId: 'u-sam',
  actorName: 'Sam',
  action,
  title: 'Buy milk',
  metadata: {},
  ...extra,
});

describe('parseActivity', () => {
  const record = {
    workspace_id: 'ws1',
    actor_id: 'u-sam',
    actor_name: 'Sam',
    action: 'task_created',
    entity_title: 'Buy milk',
    metadata: { a: 1 },
  };

  it('reads an activity row of this workspace', () => {
    expect(
      parseActivity({ table: 'workspace_activity', operation: 'INSERT', record }, 'ws1'),
    ).toEqual(event('task_created', { metadata: { a: 1 } }));
  });

  it('ignores other tables, other workspaces and malformed rows', () => {
    const ignored = [
      { table: 'tasks', operation: 'INSERT', record },
      {
        table: 'workspace_activity',
        operation: 'INSERT',
        record: { ...record, workspace_id: 'ws2' },
      },
      { table: 'workspace_activity', operation: 'INSERT', record: { workspace_id: 'ws1' } },
      { table: 'workspace_activity', operation: 'DELETE', record },
      null,
    ];
    for (const p of ignored) expect(parseActivity(p, 'ws1')).toBeNull();
  });
});

describe('activityMessage', () => {
  it('says who did what to which task', () => {
    expect(activityMessage(event('task_created'))).toBe('Sam added "Buy milk"');
    expect(activityMessage(event('task_edited'))).toBe('Sam changed "Buy milk"');
    expect(activityMessage(event('task_completed'))).toBe('Sam completed "Buy milk"');
    expect(activityMessage(event('task_reopened'))).toBe('Sam reopened "Buy milk"');
    expect(activityMessage(event('task_deleted'))).toBe('Sam deleted "Buy milk"');
  });

  it('covers categories and joins', () => {
    const cat = { title: 'House' };
    expect(activityMessage(event('category_created', cat))).toBe(
      'Sam created the category "House"',
    );
    expect(activityMessage(event('category_renamed', { ...cat, metadata: { from: 'Home' } }))).toBe(
      'Sam renamed "Home" to "House"',
    );
    expect(activityMessage(event('category_deleted', cat))).toBe(
      'Sam deleted the category "House"',
    );
    expect(
      activityMessage(event('member_joined', { title: 'Sam', metadata: { category: 'Home' } })),
    ).toBe('Sam joined "Home"');
  });

  it('shortens long titles', () => {
    const msg = activityMessage(event('task_created', { title: 'x'.repeat(100) }));
    expect(msg).toBe(`Sam added "${'x'.repeat(59)}…"`);
  });

  it('has no toast for link changes or unknown actions', () => {
    expect(activityMessage(event('link_enabled'))).toBeNull();
    expect(activityMessage(event('something_new'))).toBeNull();
  });
});

describe('createToastBatcher', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows up to 3 at once, then one summary for the rest of the burst', () => {
    const show = vi.fn();
    const batcher = createToastBatcher(show);
    for (const n of [1, 2, 3, 4, 5]) batcher.push(`change ${n}`);
    expect(show.mock.calls.map((c) => c[0])).toEqual(['change 1', 'change 2', 'change 3']);

    vi.advanceTimersByTime(2000);
    expect(show).toHaveBeenLastCalledWith('2 more changes by others');

    // A new burst starts fresh.
    batcher.push('change 6');
    expect(show).toHaveBeenLastCalledWith('change 6');
  });

  it('says "1 more change" for a single extra, and nothing when there were none', () => {
    const show = vi.fn();
    const batcher = createToastBatcher(show);
    for (const n of [1, 2, 3, 4]) batcher.push(`change ${n}`);
    vi.advanceTimersByTime(2000);
    expect(show).toHaveBeenLastCalledWith('1 more change by others');

    show.mockClear();
    batcher.push('alone');
    vi.advanceTimersByTime(2000);
    expect(show.mock.calls).toEqual([['alone']]);
  });

  it('shows nothing more after it is disposed', () => {
    const show = vi.fn();
    const batcher = createToastBatcher(show);
    for (const n of [1, 2, 3, 4]) batcher.push(`change ${n}`);
    batcher.dispose();
    vi.advanceTimersByTime(2000);
    expect(show).toHaveBeenCalledTimes(3);
  });
});
