import { useId, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Button, FormError, Input, Select, Textarea } from '@/components';
import { InlineCategoryForm } from '@/features/categories/InlineCategoryForm';
import { GENERIC_ERROR, OFFLINE_ERROR, isNetworkError } from '@/lib/errors';
import { cn } from '@/lib/cn';
import { taskFormSchema, type TaskFormValues, type TaskInput } from './schema';

type Field = keyof TaskFormValues;
type FieldErrors = Partial<Record<Field, string>>;

const PRIORITIES = [
  { id: 'low', label: 'Low', on: 'bg-prio-low-bg text-prio-low' },
  { id: 'medium', label: 'Medium', on: 'bg-prio-medium-bg text-prio-medium' },
  { id: 'high', label: 'High', on: 'bg-prio-high-bg text-prio-high' },
] as const;

const STATUSES = [
  { id: 'pending', label: 'Pending' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
] as const;

/**
 * Task fields + validation
 */
export function TaskForm({
  initial,
  categories,
  showStatus = false,
  submitLabel,
  onSubmit,
  onCancel,
  onCreateCategory,
  requireCategory = false,
}: {
  initial: TaskFormValues;
  /** The workspace's categories, for the picker. */
  categories: readonly { id: string; name: string }[];
  /** Status is only edited on existing tasks. */
  showStatus?: boolean;
  submitLabel: string;
  onSubmit: (input: TaskInput) => Promise<void>;
  onCancel: () => void;
  /** Creates a category from its name and resolves to its id. Shows "New category" when set. */
  onCreateCategory?: (name: string) => Promise<string>;
  /** In a workspace shared with you, every task must be in a shared category: no "No category". */
  requireCategory?: boolean;
}) {
  const [values, setValues] = useState<TaskFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const priorityLabelId = useId();

  const set = <K extends Field>(key: K, value: TaskFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsed = taskFormSchema.safeParse(values);
    const next: FieldErrors = {};

    for (const issue of parsed.error?.issues ?? []) {
      const key = issue.path[0] as Field;
      next[key] ??= issue.message;
    }

    // The chosen category may have been deleted while the form was open.
    if (values.categoryId && !categories.some((c) => c.id === values.categoryId)) {
      next.categoryId = 'That category no longer exists. Pick another one.';
    } else if (requireCategory && !values.categoryId) {
      next.categoryId = 'Pick a category.';
    }

    setErrors(next);
    if (!parsed.success || Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      await onSubmit(parsed.data);
    } catch (err) {
      setFormError(isNetworkError(err) ? OFFLINE_ERROR : GENERIC_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <FormError message={formError} />

      <fieldset disabled={saving} className="flex flex-col gap-5">
        <Input
          label="Title"
          value={values.title}
          onChange={(e) => set('title', e.target.value)}
          error={errors.title}
          maxLength={200}
          autoFocus
        />

        <Textarea
          label="Description (optional)"
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          error={errors.description}
          maxLength={2000}
          rows={2}
        />

        <div className="flex flex-col gap-2">
          {categories.length === 0 ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Category</span>
              <p className="text-sm text-muted">You haven't created any categories yet.</p>
            </div>
          ) : (
            <Select
              label="Category"
              value={values.categoryId ?? ''}
              onChange={(e) => set('categoryId', e.target.value || null)}
              error={errors.categoryId}
            >
              {requireCategory ? null : <option value="">No category</option>}
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}

          {onCreateCategory ? (
            creatingCategory ? (
              <InlineCategoryForm
                categories={categories}
                onCancel={() => setCreatingCategory(false)}
                onCreate={async (name) => {
                  const id = await onCreateCategory(name);
                  // Pick the new category for this task.
                  set('categoryId', id);
                  setCreatingCategory(false);
                }}
              />
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={<Plus className="size-4" />}
                onClick={() => setCreatingCategory(true)}
                className="self-start"
              >
                New category
              </Button>
            )
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <span id={priorityLabelId} className="text-sm font-medium">
            Priority
          </span>
          {/* Segmented control: one pressed button at a time (§4.4). */}
          <div
            role="group"
            aria-labelledby={priorityLabelId}
            className="flex gap-1 rounded-md bg-bg p-1"
          >
            {PRIORITIES.map((p) => {
              const pressed = values.priority === p.id;

              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => set('priority', p.id)}
                  className={cn(
                    'h-10 flex-1 rounded-sm text-sm font-medium transition-colors md:h-8',
                    'focus-visible:outline-2 focus-visible:outline-accent',
                    pressed ? cn(p.on, 'shadow-sm') : 'text-text-2 hover:bg-hover',
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {showStatus ? (
          <Select
            label="Status"
            value={values.status}
            onChange={(e) => set('status', e.target.value as TaskFormValues['status'])}
          >
            {STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Due date"
            type="date"
            value={values.dueDate}
            onChange={(e) => set('dueDate', e.target.value)}
            error={errors.dueDate}
          />
          <Input
            label="Time (optional)"
            type="time"
            value={values.dueTime}
            onChange={(e) => set('dueTime', e.target.value)}
            error={errors.dueTime}
          />
        </div>
      </fieldset>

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
