/** What happens to a category's tasks when it is deleted (§8.3.9). Matches the RPC's p_mode. */
export type DeleteMode = 'unassign' | 'delete_tasks';

export const taskCount = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`;

/** The confirm button says exactly what will happen. */
export function deleteButtonLabel(mode: DeleteMode, n: number): string {
  return mode === 'delete_tasks' && n > 0
    ? `Delete category and ${taskCount(n)}`
    : 'Delete category';
}

/** Toast after a successful delete (§8.3.9), past-tense facts (§3.7). */
export function deletedToast(mode: DeleteMode, n: number): string {
  if (n === 0) return 'Category deleted';
  return mode === 'delete_tasks'
    ? `Deleted the category and ${taskCount(n)}`
    : `Category deleted. ${taskCount(n)} moved to No category`;
}
