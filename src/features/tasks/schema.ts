import { z } from 'zod';
import { Constants, type Tables, type TablesInsert } from '@/lib/database.types';

const { task_priority, task_status } = Constants.public.Enums;

/** Empty inputs ('') become null. */
const optional = <T extends z.ZodType<string>>(schema: T) =>
  z.union([z.literal(''), schema]).transform((v) => (v === '' ? null : v));

/** Task form rules (§8.3.3). Limits match the database check constraints. */
export const taskFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title.').max(200, 'Use 200 characters or fewer.'),
    description: z.string().trim().max(2000, 'Use 2,000 characters or fewer.'),
    categoryId: z.string().nullable(),
    priority: z.enum(task_priority),
    status: z.enum(task_status),
    dueDate: optional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.')),
    dueTime: optional(z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Enter a valid time.')),
  })
  .superRefine((task, ctx) => {
    // The database requires a date whenever there is a time.
    if (task.dueTime && !task.dueDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['dueTime'],
        message: 'Pick a due date for this time, or clear the time.',
      });
    }
  });

/** What the form holds while editing: dates and times are '' when empty. */
export type TaskFormValues = z.input<typeof taskFormSchema>;
/** What a valid form produces: empty dates and times are null. */
export type TaskInput = z.output<typeof taskFormSchema>;

/** A blank form. A new task only needs a title (§7). */
export function emptyTaskForm(
  defaults: { dueDate?: string; categoryId?: string } = {},
): TaskFormValues {
  return {
    title: '',
    description: '',
    categoryId: defaults.categoryId ?? null,
    priority: 'medium',
    status: 'pending',
    dueDate: defaults.dueDate ?? '',
    dueTime: '',
  };
}

/** A saved task → form values, for editing. Nulls become '' and times drop the seconds. */
export function taskToForm(task: Tables<'tasks'>): TaskFormValues {
  return {
    title: task.title,
    description: task.description,
    categoryId: task.category_id,
    priority: task.priority,
    status: task.status,
    dueDate: task.due_date ?? '',
    dueTime: task.due_time?.slice(0, 5) ?? '',
  };
}

/** Form values → database columns. Server-owned columns (version, created_by…) are never sent. */
export function toTaskColumns(input: TaskInput) {
  return {
    title: input.title,
    description: input.description,
    category_id: input.categoryId,
    priority: input.priority,
    status: input.status,
    due_date: input.dueDate,
    due_time: input.dueTime,
  } satisfies Partial<TablesInsert<'tasks'>>;
}
