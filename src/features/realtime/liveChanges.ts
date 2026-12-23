import type { Category } from '@/features/categories/useCategories';
import type { Task } from '@/features/tasks/useTasks';

export type RowChange<T> =
  { operation: 'INSERT' | 'UPDATE'; record: T } | { operation: 'DELETE'; id: string };

export type LiveChange =
  | { table: 'tasks'; change: RowChange<Task> }
  | { table: 'categories'; change: RowChange<Category> };

interface Versioned {
  id: string;
  version: number;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isRow = (v: unknown): v is Versioned & { workspace_id: string } =>
  isObject(v) &&
  typeof v.id === 'string' &&
  typeof v.version === 'number' &&
  typeof v.workspace_id === 'string';

export function parseLiveChange(payload: unknown, workspaceId: string): LiveChange | null {
  if (!isObject(payload)) return null;
  const { table, operation, record, old_record: old } = payload;
  if (table !== 'tasks' && table !== 'categories') return null;

  let change: RowChange<Versioned>;
  if (operation === 'INSERT' || operation === 'UPDATE') {
    if (!isRow(record) || record.workspace_id !== workspaceId) return null;
    change = { operation, record };
  } else if (operation === 'DELETE') {
    if (!isRow(old) || old.workspace_id !== workspaceId) return null;
    change = { operation, id: old.id };
  } else {
    return null;
  }
  return { table, change } as LiveChange;
}

export function applyRowChange<T extends Versioned>(list: readonly T[], change: RowChange<T>): T[] {
  if (change.operation === 'DELETE') {
    return list.some((r) => r.id === change.id)
      ? list.filter((r) => r.id !== change.id)
      : (list as T[]);
  }
  const { record } = change;
  const current = list.find((r) => r.id === record.id);
  if (!current) return [...list, record];
  if (current.version >= record.version) return list as T[];
  return list.map((r) => (r === current ? record : r));
}
