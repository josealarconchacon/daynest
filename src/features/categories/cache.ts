import { sortCategories } from './order';

interface Versioned {
  id: string;
  version: number;
  position: number;
  created_at: string;
}

/**
 * Puts a saved row into the cached list (§5.5 merge rule): a row replaces the cached one only
 * if it is at least as new (`version` is bumped by the database on every update), so a slow,
 * older response can never undo a newer one. Unknown rows are added; the list stays sorted.
 */
export function mergeCategory<T extends Versioned>(list: readonly T[], row: T): T[] {
  const current = list.find((c) => c.id === row.id);
  if (current && current.version > row.version) return [...list];
  return sortCategories([...list.filter((c) => c.id !== row.id), row]);
}

export function removeCategory<T extends { id: string }>(list: readonly T[], id: string): T[] {
  return list.filter((c) => c.id !== id);
}
