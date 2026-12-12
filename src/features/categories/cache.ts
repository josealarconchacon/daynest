import { sortCategories } from './order';

interface Versioned {
  id: string;
  version: number;
  position: number;
  created_at: string;
}

export function mergeCategory<T extends Versioned>(list: readonly T[], row: T): T[] {
  const current = list.find((c) => c.id === row.id);
  if (current && current.version > row.version) return [...list];
  return sortCategories([...list.filter((c) => c.id !== row.id), row]);
}

export function removeCategory<T extends { id: string }>(list: readonly T[], id: string): T[] {
  return list.filter((c) => c.id !== id);
}
