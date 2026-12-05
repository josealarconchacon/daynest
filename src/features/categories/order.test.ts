import { describe, expect, it } from 'vitest';
import { movedAnnouncement, planMove, positionBetween, sortCategories } from './order';

const cat = (id: string, position: number, version = 1) => ({
  id,
  position,
  version,
  created_at: '2026-12-01T10:00:00Z',
});
// A, B, C, D at the usual spacing.
const list = [cat('A', 1024), cat('B', 2048), cat('C', 3072), cat('D', 4096)];

/** Apply planned updates and return the resulting order of ids. */
function apply(items: typeof list, updates: ReturnType<typeof planMove>) {
  const moved = items.map((c) => ({ ...c, ...updates.find((u) => u.id === c.id) }));
  return sortCategories(moved).map((c) => c.id);
}

describe('positionBetween', () => {
  it('takes the midpoint between two neighbours', () => {
    expect(positionBetween(1024, 2048)).toBe(1536);
  });
  it('steps past the only neighbour at either end', () => {
    expect(positionBetween(4096, undefined)).toBe(5120);
    expect(positionBetween(undefined, 1024)).toBe(0);
    expect(positionBetween()).toBe(1024);
  });
});

describe('planMove (§8.1 reorder)', () => {
  it('writes only the moved category, between its new neighbours', () => {
    const updates = planMove(list, 'D', 1); // D between A and B
    expect(updates).toEqual([{ id: 'D', position: 1536, baseVersion: 1 }]);
    expect(apply(list, updates)).toEqual(['A', 'D', 'B', 'C']);
  });

  it.each([
    ['C', 0, ['C', 'A', 'B', 'D']], // to the top
    ['A', 3, ['B', 'C', 'D', 'A']], // to the bottom
    ['B', 2, ['A', 'C', 'B', 'D']], // one down
    ['C', 1, ['A', 'C', 'B', 'D']], // one up
  ] as const)('moves %s to index %i', (id, to, expected) => {
    expect(apply(list, planMove(list, id, to))).toEqual(expected);
  });

  it('does nothing when the category stays put or is unknown', () => {
    expect(planMove(list, 'B', 1)).toEqual([]);
    expect(planMove(list, 'Z', 0)).toEqual([]);
  });

  it('clamps out-of-range targets', () => {
    expect(apply(list, planMove(list, 'A', 99))).toEqual(['B', 'C', 'D', 'A']);
    expect(apply(list, planMove(list, 'D', -5))).toEqual(['D', 'A', 'B', 'C']);
  });

  it('sends the version each write is based on', () => {
    const versioned = [cat('A', 1024, 7), cat('B', 2048, 3)];
    expect(planMove(versioned, 'B', 0)).toEqual([{ id: 'B', position: 0, baseVersion: 3 }]);
  });

  it('renumbers the whole list when the gap is too small to split', () => {
    const tight = [cat('A', 1), cat('B', 1 + 1e-7), cat('C', 2), cat('D', 3)];
    const updates = planMove(tight, 'D', 1); // between A and B: gap 1e-7
    expect(updates.length).toBeGreaterThan(1);
    expect(apply(tight, updates)).toEqual(['A', 'D', 'B', 'C']);
    // Everything lands back on the 1024 grid.
    expect(Object.fromEntries(updates.map((u) => [u.id, u.position]))).toEqual({
      A: 1024,
      D: 2048,
      B: 3072,
      C: 4096,
    });
  });

  it('keeps splitting the same gap safely, rebalancing when it gets too small', () => {
    const step = (items: typeof list, id: string, to: number) => {
      const updates = planMove(items, id, to);
      return sortCategories(items.map((c) => ({ ...c, ...updates.find((u) => u.id === c.id) })));
    };
    let items = [cat('A', 1024), cat('B', 2048), cat('X', 3072)];
    // Repeatedly squeeze into the gap right after A: each move halves it (60 halvings in all,
    // far past MIN_POSITION_GAP), so this also exercises the rebalance path.
    for (let i = 0; i < 30; i++) {
      items = step(items, 'X', 1);
      expect(items.map((c) => c.id)).toEqual(['A', 'X', 'B']);
      items = step(items, 'B', 1);
      expect(items.map((c) => c.id)).toEqual(['A', 'B', 'X']);
    }
  });
});

describe('movedAnnouncement', () => {
  it('uses 1-based positions', () => {
    expect(movedAnnouncement('Work', 1, 4)).toBe('Moved Work to position 2 of 4');
  });
});
