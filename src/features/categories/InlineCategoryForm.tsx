import { useState } from 'react';
import { Button, Input } from '@/components';
import { categoryErrorMessage, duplicateCategoryMessage } from '@/lib/errors';
import { categoryFormSchema, findDuplicateName } from './schema';

/**
 * Creates a category by name from inside the task form, without leaving the form.
 */
export function InlineCategoryForm({
  categories,
  onCreate,
  onCancel,
}: {
  /** Existing categories, for the instant duplicate-name check. */
  categories: readonly { id: string; name: string }[];
  /** Saves the category. Throws to show an error and keep the name. */
  onCreate: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  async function create() {
    const parsed = categoryFormSchema.shape.name.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    if (findDuplicateName(parsed.data, categories)) {
      setError(duplicateCategoryMessage(parsed.data));
      return;
    }

    setError(undefined);
    setSaving(true);
    try {
      await onCreate(parsed.data);
    } catch (err) {
      setError(categoryErrorMessage(err, parsed.data));
      setSaving(false); // on success the parent hides this form, so only reset on failure
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-bg p-3">
      <Input
        label="New category name"
        value={name}
        maxLength={40}
        autoFocus
        disabled={saving}
        error={error}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          // Enter would submit the task form around this one.
          if (e.key !== 'Enter') return;
          e.preventDefault();
          void create();
        }}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="button" size="sm" loading={saving} onClick={() => void create()}>
          Add category
        </Button>
      </div>
    </div>
  );
}
