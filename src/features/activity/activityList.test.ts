import { describe, expect, it } from 'vitest';
import { activityText, groupByDay } from './activityList';
import { addActivity, parseActivityRow, type ActivityRow } from './useActivity';

const row = (id: number, extra: Partial<ActivityRow> = {}): ActivityRow => ({
  id,
  workspace_id: 'ws1',
  actor_id: 'u-sam',
  actor_name: 'Sam',
  action: 'task_created',
  entity_type: 'task',
  entity_id: null,
  entity_title: 'Buy milk',
  metadata: {},
  created_at: '2026-12-28T12:00:00',
  ...extra,
});

describe('activityText', () => {
  it('names the person, or "You" for your own changes', () => {
    expect(activityText(row(1), 'u-me')).toBe('Sam added "Buy milk"');
    expect(activityText(row(1), 'u-sam')).toBe('You added "Buy milk"');
  });

  it('a deleted account keeps its name, even before your own id is known', () => {
    expect(activityText(row(1, { actor_id: null }), undefined)).toBe('Sam added "Buy milk"');
  });

  it.each([
    ['link_enabled', 'Home', 'Sam turned on sharing for "Home"'],
    ['link_regenerated', 'Home', 'Sam replaced the share link for "Home"'],
    ['link_revoked', null, 'Sam turned off sharing'],
    ['workspace_renamed', 'Family', 'Sam renamed the workspace to "Family"'],
    ['something_new', 'X', 'Sam made a change'],
  ])('%s has its own text', (action, entity_title, text) => {
    expect(activityText(row(1, { action, entity_title }), 'u-me')).toBe(text);
  });
});

it('groupByDay groups by local day and keeps the order', () => {
  const rows = [row(3), row(2), row(1, { created_at: '2026-12-27T23:59:00' })];
  expect(groupByDay(rows).map((g) => [g.day, g.rows.map((r) => r.id)])).toEqual([
    ['2026-12-28', [3, 2]],
    ['2026-12-27', [1]],
  ]);
});

describe('live rows', () => {
  it('parses only new activity of this workspace', () => {
    const payload = { table: 'workspace_activity', operation: 'INSERT', record: row(1) };
    expect(parseActivityRow(payload, 'ws1')).toEqual(row(1));
    expect(parseActivityRow(payload, 'ws2')).toBeNull();
    expect(parseActivityRow({ ...payload, table: 'tasks' }, 'ws1')).toBeNull();
    expect(parseActivityRow({ ...payload, record: null }, 'ws1')).toBeNull();
    expect(parseActivityRow(null, 'ws1')).toBeNull();
  });

  it('adds a row newest first, once, and leaves an unloaded list alone', () => {
    const data = { pages: [[row(4), row(2)], [row(1)]], pageParams: [null, 2] };
    const ids = (d: typeof data | undefined) => d?.pages.map((p) => p.map((r) => r.id));
    expect(ids(addActivity(data, row(5)) as typeof data)).toEqual([[5, 4, 2], [1]]);
    expect(ids(addActivity(data, row(3)) as typeof data)).toEqual([[4, 3, 2], [1]]);
    expect(addActivity(data, row(1))).toBe(data);
    expect(addActivity(undefined, row(1))).toBeUndefined();
  });
});
