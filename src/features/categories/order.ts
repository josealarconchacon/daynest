/**
 * Category order. Each category has a numeric `position`; the list is sorted by it.
 */
export const POSITION_STEP = 1024;

interface Positioned {
  position: number;
  created_at: string;
}

/** Position for a category appended to the end of the list. */
export function nextPosition(categories: readonly Positioned[]): number {
  if (categories.length === 0) return POSITION_STEP;
  return Math.max(...categories.map((c) => c.position)) + POSITION_STEP;
}

/** Sort by position; ties (two people adding at once) fall back to creation time. */
export function sortCategories<T extends Positioned>(categories: readonly T[]): T[] {
  return [...categories].sort(
    (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
  );
}

/** Below this gap between neighbours, positions are renumbered instead of halved again. */
export const MIN_POSITION_GAP = 1e-6;

export function positionBetween(before?: number, after?: number): number {
  if (before !== undefined && after !== undefined) return (before + after) / 2;
  if (before !== undefined) return before + POSITION_STEP;
  if (after !== undefined) return after - POSITION_STEP;
  return POSITION_STEP;
}

export interface PositionUpdate {
  id: string;
  position: number;
  /** The version this change is based on (optimistic concurrency, §5.6). */
  baseVersion: number;
}

interface Movable {
  id: string;
  position: number;
  version: number;
}

export function planMove(list: readonly Movable[], id: string, toIndex: number): PositionUpdate[] {
  const from = list.findIndex((c) => c.id === id);
  const moving = list[from];
  if (!moving) return [];
  const others = list.filter((c) => c.id !== id);
  const to = Math.max(0, Math.min(toIndex, others.length));
  if (to === from) return [];

  const before = others[to - 1]?.position;
  const after = others[to]?.position;
  const position = positionBetween(before, after);
  const tooTight =
    (before !== undefined && position - before < MIN_POSITION_GAP) ||
    (after !== undefined && after - position < MIN_POSITION_GAP);

  if (!tooTight) return [{ id, position, baseVersion: moving.version }];

  // Rebalance: renumber the whole list in its new order, writing only what changes.
  const reordered = [...others.slice(0, to), moving, ...others.slice(to)];
  return reordered.flatMap((c, i) => {
    const next = (i + 1) * POSITION_STEP;
    return c.position === next ? [] : [{ id: c.id, position: next, baseVersion: c.version }];
  });
}

/** Screen-reader announcement after a move */
export function movedAnnouncement(name: string, index: number, total: number): string {
  return `Moved ${name} to position ${index + 1} of ${total}`;
}
