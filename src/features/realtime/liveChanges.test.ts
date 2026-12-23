import { describe, expect, it } from 'vitest';
import { applyRowChange, parseLiveChange } from './liveChanges';

const row = (id: string, version: number, extra: Record<string, unknown> = {}) => ({
  id,
  version,
  workspace_id: 'ws1',
  ...extra,
});

describe('parseLiveChange', () => {
  it('reads an insert or update of a task or category', () => {
    expect(
      parseLiveChange({ table: 'tasks', operation: 'INSERT', record: row('t1', 1) }, 'ws1'),
    ).toEqual({ table: 'tasks', change: { operation: 'INSERT', record: row('t1', 1) } });
    expect(
      parseLiveChange(
        {
          table: 'categories',
          operation: 'UPDATE',
          record: row('c1', 2),
          old_record: row('c1', 1),
        },
        'ws1',
      ),
    ).toEqual({ table: 'categories', change: { operation: 'UPDATE', record: row('c1', 2) } });
  });

  it('reads a delete as the deleted row’s id', () => {
    expect(
      parseLiveChange(
        { table: 'tasks', operation: 'DELETE', record: null, old_record: row('t1', 3) },
        'ws1',
      ),
    ).toEqual({ table: 'tasks', change: { operation: 'DELETE', id: 't1' } });
  });

  it('ignores other tables, other workspaces and malformed messages', () => {
    const ignored = [
      { table: 'workspace_activity', operation: 'INSERT', record: row('a1', 1) },
      { table: 'tasks', operation: 'INSERT', record: { ...row('t1', 1), workspace_id: 'ws2' } },
      { table: 'tasks', operation: 'INSERT', record: { id: 't1' } },
      { table: 'tasks', operation: 'DELETE', old_record: null },
      { table: 'tasks', operation: 'TRUNCATE', record: row('t1', 1) },
      'not an object',
      null,
    ];
    for (const payload of ignored) expect(parseLiveChange(payload, 'ws1')).toBeNull();
  });
});

describe('applyRowChange', () => {
  const list = [row('a', 1), row('b', 2)];

  it('adds a new row at the end', () => {
    expect(applyRowChange(list, { operation: 'INSERT', record: row('c', 1) })).toEqual([
      ...list,
      row('c', 1),
    ]);
  });

  it('replaces a row with a newer version, in place', () => {
    const next = applyRowChange(list, { operation: 'UPDATE', record: row('a', 2, { title: 'x' }) });
    expect(next).toEqual([row('a', 2, { title: 'x' }), row('b', 2)]);
  });

  it('keeps the cached row when the incoming one is not newer (own echo, late message)', () => {
    expect(applyRowChange(list, { operation: 'UPDATE', record: row('b', 2) })).toBe(list);
    expect(applyRowChange(list, { operation: 'UPDATE', record: row('b', 1) })).toBe(list);
  });

  it('replaces an unsaved row (version 0) when the saved one arrives', () => {
    const pending = [row('q', 0)];
    expect(applyRowChange(pending, { operation: 'INSERT', record: row('q', 1) })).toEqual([
      row('q', 1),
    ]);
  });

  it('removes a deleted row; deleting an unknown id changes nothing', () => {
    expect(applyRowChange(list, { operation: 'DELETE', id: 'a' })).toEqual([row('b', 2)]);
    expect(applyRowChange(list, { operation: 'DELETE', id: 'zzz' })).toBe(list);
  });
});
