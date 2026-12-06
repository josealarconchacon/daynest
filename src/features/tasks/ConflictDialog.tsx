import { useState } from 'react';
import { Button } from '@/components';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { formatDue, todayLocal, type IsoDate } from '@/lib/dates';
import { toTaskColumns, type TaskInput } from './schema';
import type { Task } from './useTasks';

const PRIORITY = { low: 'Low', medium: 'Medium', high: 'High' } as const;
const STATUS = { pending: 'Pending', in_progress: 'In progress', completed: 'Completed' } as const;

type Fields = Pick<
  Task,
  'title' | 'description' | 'category_id' | 'priority' | 'status' | 'due_date' | 'due_time'
>;

/** Each field as people read it. */
function describe(t: Fields, categories: ReadonlyMap<string, string>, today: IsoDate) {
  return {
    Title: t.title,
    Description: t.description || 'None',
    Category: t.category_id ? (categories.get(t.category_id) ?? 'Deleted category') : 'None',
    Priority: PRIORITY[t.priority],
    Status: STATUS[t.status],
    Due: formatDue(t.due_date, t.due_time, today) ?? 'No date',
  };
}

/** The fields where the saved task and the user's version differ. */
function conflictRows(
  latest: Task,
  mine: TaskInput,
  categories: ReadonlyMap<string, string>,
  today: IsoDate,
) {
  const a = describe(latest, categories, today);
  const b = describe(toTaskColumns(mine), categories, today);
  return (Object.keys(a) as (keyof typeof a)[])
    .filter((label) => a[label] !== b[label])
    .map((label) => ({ label, latest: a[label], mine: b[label] }));
}

export function ConflictDialog({
  latest,
  mine,
  categories,
  onReviewLatest,
  onSaveMine,
  onCancel,
}: {
  latest: Task;
  mine: TaskInput;
  /** Category names by id. */
  categories: ReadonlyMap<string, string>;
  onReviewLatest: () => void;
  onSaveMine: () => Promise<void>;
  onCancel: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const rows = conflictRows(latest, mine, categories, todayLocal());

  async function saveMine() {
    setSaving(true);
    try {
      await onSaveMine();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onCancel();
      }}
      title="This task just changed"
      maxWidth={540}
    >
      {/* In the body, not `description`: the mobile sheet has no description slot. */}
      <p className="mb-4 text-sm text-text-2">Someone saved it while you were editing.</p>
      {rows.length > 0 ? (
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold tracking-[0.06em] text-muted uppercase">
              {/* REVIEW: this header is empty, so screen readers announce nothing. Give it hidden text. */}
              <th className="w-24 pb-2" />
              <th className="pb-2">Latest saved</th>
              <th className="pb-2">Your version</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-border align-top">
                <th scope="row" className="py-2 pr-2 text-left font-medium text-text-2">
                  {row.label}
                </th>
                <td className="py-2 pr-2 break-words">{row.latest}</td>
                <td className="py-2 break-words">{row.mine}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-sm text-text-2">Their changes match yours.</p>
      )}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onReviewLatest} disabled={saving}>
          Review latest version
        </Button>
        <Button type="button" onClick={() => void saveMine()} loading={saving}>
          Save my version
        </Button>
      </div>
    </ResponsiveDialog>
  );
}
