import { describe, expect, it } from 'vitest';
import { emptyTaskForm, taskFormSchema, toTaskColumns, type TaskFormValues } from './schema';

const form = (patch: Partial<TaskFormValues> = {}): TaskFormValues => ({
  ...emptyTaskForm(),
  title: 'Buy milk',
  ...patch,
});
const firstError = (values: TaskFormValues) =>
  taskFormSchema.safeParse(values).error?.issues[0]?.message;

describe('taskFormSchema (§8.3.3)', () => {
  it('accepts a title-only task', () => {
    expect(taskFormSchema.parse(form())).toEqual({
      title: 'Buy milk',
      description: '',
      categoryId: null,
      priority: 'medium',
      status: 'pending',
      dueDate: null,
      dueTime: null,
    });
  });

  it('trims the title and description', () => {
    const r = taskFormSchema.parse(form({ title: '  Buy milk  ', description: ' 2% ' }));
    expect(r).toMatchObject({ title: 'Buy milk', description: '2%' });
  });

  it.each([
    [{ title: '' }, 'Enter a title.'],
    [{ title: '    ' }, 'Enter a title.'],
    [{ title: 'x'.repeat(201) }, 'Use 200 characters or fewer.'],
    [{ description: 'x'.repeat(2001) }, 'Use 2,000 characters or fewer.'],
    [{ dueTime: '15:30' }, 'Pick a due date for this time, or clear the time.'],
    [{ dueDate: '12/05/2026' }, 'Enter a valid date.'],
  ])('rejects %o', (patch, message) => {
    expect(firstError(form(patch))).toBe(message);
  });

  it('turns empty date and time into null, and keeps real ones', () => {
    const r = taskFormSchema.parse(form({ dueDate: '2026-12-05', dueTime: '15:30' }));
    expect(r).toMatchObject({ dueDate: '2026-12-05', dueTime: '15:30' });
  });

  it('only accepts the database priorities and statuses', () => {
    expect(firstError(form({ priority: 'urgent' as 'high' }))).toBeDefined();
    expect(firstError(form({ status: 'blocked' as 'pending' }))).toBeDefined();
  });
});

describe('emptyTaskForm', () => {
  it('defaults to medium priority, pending, no date', () => {
    expect(emptyTaskForm()).toMatchObject({ priority: 'medium', status: 'pending', dueDate: '' });
  });

  it('accepts a default date and category (e.g. from Today or a category page)', () => {
    expect(emptyTaskForm({ dueDate: '2026-12-05', categoryId: 'c1' })).toMatchObject({
      dueDate: '2026-12-05',
      categoryId: 'c1',
    });
  });
});

describe('toTaskColumns', () => {
  it('maps form fields to database columns', () => {
    const input = taskFormSchema.parse(form({ categoryId: 'c1', dueDate: '2026-12-05' }));
    expect(toTaskColumns(input)).toEqual({
      title: 'Buy milk',
      description: '',
      category_id: 'c1',
      priority: 'medium',
      status: 'pending',
      due_date: '2026-12-05',
      due_time: null,
    });
  });
});
