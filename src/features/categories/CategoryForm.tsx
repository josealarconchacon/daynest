import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, FormError, Input, Textarea } from '@/components';
import { categoryErrorMessage, duplicateCategoryMessage } from '@/lib/errors';
import { CategoryBadge } from './CategoryBadge';
import { ColorPicker, IconPicker } from './pickers';
import {
  categoryFormSchema,
  findDuplicateName,
  type CategoryFormValues,
  type CategoryInput,
} from './schema';
import type { Category } from './useCategories';

type FieldErrors = Partial<Record<'name' | 'description', string>>;

/**
 * The category form (create and edit) owns its field state; the parent decides what saving
 * means through `onSubmit` and closes the dialog when it's done. If the parent keeps the
 * dialog open (failure or conflict), the form stays filled with everything the user typed.
 */
export function CategoryForm({
  initial,
  categories,
  exceptId,
  notice,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: CategoryFormValues;
  /** Existing categories, for the instant duplicate-name check. */
  categories: readonly Category[];
  /** When editing: the category itself, so keeping its own name isn't a "duplicate". */
  exceptId?: string;
  /** A message from the parent shown above the fields, e.g. an edit conflict. */
  notice?: ReactNode;
  submitLabel: string;
  onSubmit: (input: CategoryInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<CategoryFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsed = categoryFormSchema.safeParse(values);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if ((key === 'name' || key === 'description') && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    // Instant check against the categories we already have; the database index is the
    // real guarantee (e.g. two people creating "Home" at the same moment).
    if (findDuplicateName(parsed.data.name, categories, exceptId)) {
      setErrors({ name: duplicateCategoryMessage(parsed.data.name) });
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await onSubmit(parsed.data);
    } catch (err) {
      const message = categoryErrorMessage(err, parsed.data.name);
      if (message === duplicateCategoryMessage(parsed.data.name)) setErrors({ name: message });
      else setFormError(message);
    } finally {
      // On success the dialog usually closes (unmounting the form); if it stays open, re-enable it.
      setSaving(false);
    }
  }

  const previewName = values.name.trim();

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex items-center gap-3 rounded-md bg-bg px-3 py-2.5" aria-hidden>
        <CategoryBadge color={values.color} icon={values.icon} />
        <span className={previewName ? 'truncate font-medium' : 'text-muted'}>
          {previewName || 'Category name'}
        </span>
      </div>

      {notice ? (
        <div
          role="status"
          className="rounded-sm border border-warning-border bg-warning-bg px-3 py-2.5 text-sm text-warning-ink"
        >
          {notice}
        </div>
      ) : null}
      <FormError message={formError} />

      <Input
        label="Name"
        value={values.name}
        onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
        error={errors.name}
        maxLength={40}
        disabled={saving}
        autoFocus
      />
      <Textarea
        label="Description (optional)"
        value={values.description}
        onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
        error={errors.description}
        maxLength={200}
        rows={2}
        disabled={saving}
      />
      <ColorPicker
        value={values.color}
        onChange={(color) => setValues((v) => ({ ...v, color }))}
        disabled={saving}
      />
      <IconPicker
        value={values.icon}
        onChange={(icon) => setValues((v) => ({ ...v, icon }))}
        disabled={saving}
      />

      <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
