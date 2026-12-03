import { describe, expect, it } from 'vitest';
import { mergeCategory, removeCategory } from './cache';
import { isSameCategory } from './schema';

const row = (id: string, version: number, position = 1024, name = id) => ({
  id,
  version,
  position,
  name,
  created_at: '2026-12-01T10:00:00Z',
});

describe('mergeCategory (§5.5 version rule)', () => {
  it('replaces a cached row with a newer version', () => {
    const merged = mergeCategory([row('a', 1, 1024, 'Old')], row('a', 2, 1024, 'New'));
    expect(merged).toEqual([row('a', 2, 1024, 'New')]);
  });

  it('ignores an older version that arrives late', () => {
    const merged = mergeCategory([row('a', 3, 1024, 'Newest')], row('a', 2, 1024, 'Stale'));
    expect(merged[0]?.name).toBe('Newest');
  });

  it('adds unknown rows and keeps the list in order', () => {
    const merged = mergeCategory([row('a', 1, 1024), row('c', 1, 3072)], row('b', 1, 2048));
    expect(merged.map((c) => c.id)).toEqual(['a', 'b', 'c']);
  });

  it('removes by id', () => {
    expect(removeCategory([row('a', 1), row('b', 1)], 'a').map((c) => c.id)).toEqual(['b']);
  });
});

describe('isSameCategory', () => {
  const base = { name: 'Home', description: '', color: 'teal', icon: null } as const;

  it('detects no-op edits', () => {
    expect(isSameCategory(base, { ...base })).toBe(true);
  });

  it.each([
    { name: 'Household' },
    { description: 'x' },
    { color: 'red' },
    { icon: 'home' },
  ] as const)('detects a change to %o', (patch) => {
    expect(isSameCategory(base, { ...base, ...patch })).toBe(false);
  });
});
