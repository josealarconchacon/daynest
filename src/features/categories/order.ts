/**
 * Category order. Each category has a numeric `position`; the list is sorted by it.
 * New categories go 1024 after the last one, leaving room to insert between neighbours
 * later (Phase 2d) without renumbering everything.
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
