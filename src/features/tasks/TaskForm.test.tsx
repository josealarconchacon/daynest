import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TaskForm } from './TaskForm';
import { emptyTaskForm, type TaskFormValues, type TaskInput } from './schema';

const categories = [
  { id: 'c1', name: 'Home' },
  { id: 'c2', name: 'Work' },
];

function setup({
  initial = emptyTaskForm(),
  cats = categories,
  showStatus = false,
  onSubmit = vi.fn<(input: TaskInput) => Promise<void>>().mockResolvedValue(undefined),
  onCreateCategory,
  requireCategory = false,
}: {
  initial?: TaskFormValues;
  cats?: typeof categories;
  showStatus?: boolean;
  onSubmit?: (input: TaskInput) => Promise<void>;
  onCreateCategory?: (name: string) => Promise<string>;
  requireCategory?: boolean;
} = {}) {
  render(
    <TaskForm
      initial={initial}
      categories={cats}
      showStatus={showStatus}
      submitLabel="Create task"
      onSubmit={onSubmit}
      onCancel={vi.fn()}
      onCreateCategory={onCreateCategory}
      requireCategory={requireCategory}
    />,
  );
  return { user: userEvent.setup(), onSubmit };
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Create task' }));

describe('TaskForm (§8.3.3)', () => {
  it('saves a task with only a title', async () => {
    const { user, onSubmit } = setup();
    await user.type(screen.getByLabelText('Title'), 'Buy milk');
    await submit(user);
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Buy milk',
      description: '',
      categoryId: null,
      priority: 'medium',
      status: 'pending',
      dueDate: null,
      dueTime: null,
    });
  });

  it('requires a title', async () => {
    const { user, onSubmit } = setup();
    await submit(user);
    expect(screen.getByText('Enter a title.')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('requires a date when a time is set', async () => {
    const { user, onSubmit } = setup();
    await user.type(screen.getByLabelText('Title'), 'Call mom');
    await user.type(screen.getByLabelText('Time (optional)'), '15:30');
    await submit(user);
    expect(
      screen.getByText('Pick a due date for this time, or clear the time.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends the chosen category, priority, date and time', async () => {
    const { user, onSubmit } = setup();
    await user.type(screen.getByLabelText('Title'), 'Report');
    await user.selectOptions(screen.getByLabelText('Category'), 'Work');
    await user.click(screen.getByRole('button', { name: 'High' }));
    await user.type(screen.getByLabelText('Due date'), '2026-12-08');
    await user.type(screen.getByLabelText('Time (optional)'), '09:00');
    await submit(user);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'c2',
        priority: 'high',
        dueDate: '2026-12-08',
        dueTime: '09:00',
      }),
    );
  });

  it('shows which priority is selected', async () => {
    const { user } = setup();
    expect(screen.getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Low' }));
    expect(screen.getByRole('button', { name: 'Low' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('starts from the given defaults (e.g. due today on the Today page)', () => {
    setup({ initial: emptyTaskForm({ dueDate: '2026-12-05', categoryId: 'c1' }) });
    expect(screen.getByLabelText('Due date')).toHaveValue('2026-12-05');
    expect(screen.getByLabelText('Category')).toHaveValue('c1');
  });

  it('explains when there are no categories yet', () => {
    setup({ cats: [] });
    expect(screen.getByText("You haven't created any categories yet.")).toBeInTheDocument();
    expect(screen.queryByLabelText('Category')).not.toBeInTheDocument();
  });

  it('rejects a category that was deleted while the form was open', async () => {
    const { user, onSubmit } = setup({ initial: { ...emptyTaskForm(), categoryId: 'gone' } });
    await user.type(screen.getByLabelText('Title'), 'Laundry');
    await submit(user);
    expect(
      screen.getByText('That category no longer exists. Pick another one.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows status only when asked (editing)', () => {
    setup({ showStatus: true });
    expect(screen.getByLabelText('Status')).toHaveValue('pending');
  });

  it('keeps everything the user typed when saving fails', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const { user } = setup({ onSubmit });
    await user.type(screen.getByLabelText('Title'), 'Buy milk');
    await user.type(screen.getByLabelText('Description (optional)'), '2%');
    await submit(user);
    expect(await screen.findByRole('alert')).toHaveTextContent("You're offline.");
    expect(screen.getByLabelText('Title')).toHaveValue('Buy milk');
    expect(screen.getByLabelText('Description (optional)')).toHaveValue('2%');
    expect(screen.getByRole('button', { name: 'Create task' })).toBeEnabled();
  });

  describe('in a workspace shared with you (requireCategory)', () => {
    it('offers only the shared categories, no "No category"', () => {
      setup({ requireCategory: true, initial: emptyTaskForm({ categoryId: 'c1' }) });
      const options = screen.getAllByRole('option').map((o) => o.textContent);
      expect(options).toEqual(['Home', 'Work']);
      expect(screen.getByLabelText('Category')).toHaveValue('c1');
    });

    it('asks for a category when none is picked', async () => {
      const { user, onSubmit } = setup({ requireCategory: true });
      await user.type(screen.getByLabelText('Title'), 'Buy milk');
      await submit(user);
      expect(screen.getByText('Pick a category.')).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  describe('New category (inline)', () => {
    it('is hidden unless the parent can create categories', () => {
      setup();
      expect(screen.queryByRole('button', { name: 'New category' })).toBeNull();
    });

    it('creates the category and picks it for the task', async () => {
      // The parent's list grows once the category is saved, like the cache update does.
      const cats = [...categories];
      const onCreateCategory = vi.fn(async (name: string) => {
        cats.push({ id: 'c3', name });
        return 'c3';
      });
      const { user, onSubmit } = setup({ cats, onCreateCategory });

      await user.type(screen.getByLabelText('Title'), 'Groceries');
      await user.click(screen.getByRole('button', { name: 'New category' }));
      await user.type(screen.getByLabelText('New category name'), 'Errands{Enter}');

      expect(onCreateCategory).toHaveBeenCalledWith('Errands');
      expect(screen.queryByLabelText('New category name')).toBeNull();
      expect(screen.getByLabelText('Category')).toHaveValue('c3');
      // Enter in the inline field didn't save the task.
      expect(onSubmit).not.toHaveBeenCalled();

      await submit(user);
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'c3' }));
    });

    it('is offered even when there are no categories yet', () => {
      setup({ cats: [], onCreateCategory: vi.fn() });
      expect(screen.getByText("You haven't created any categories yet.")).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'New category' })).toBeInTheDocument();
    });
  });
});
