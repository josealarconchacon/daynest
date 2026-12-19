import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { NewTaskButton } from './NewTaskButton';

const mutateAsync = vi.fn();
const createCategory = vi.fn();
// Shared with the mock, so a saved category shows up in the list like the cache update does.
const categories = [{ id: 'c1', name: 'Home' }];

vi.mock('./useTaskMutations', () => ({ useCreateTask: () => ({ mutateAsync }) }));
vi.mock('@/features/categories/useCategories', () => ({
  useCategories: () => ({ data: categories }),
  useCreateCategory: () => ({ mutateAsync: createCategory }),
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

const workspace = { id: 'ws1', name: "Maya's workspace" } as MyWorkspace;

function setup(props: Parameters<typeof NewTaskButton>[0] = {}, isOwner = true) {
  render(
    <WorkspaceContext.Provider value={{ workspace, isOwner }}>
      <NewTaskButton {...props} />
    </WorkspaceContext.Provider>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  mutateAsync.mockReset();
  createCategory.mockReset();
  categories.splice(1); // keep only Home
  vi.mocked(toast).mockClear();
});

describe('NewTaskButton (§8.3.3)', () => {
  it('creates a task and closes once the server confirms', async () => {
    mutateAsync.mockResolvedValue({ id: 't1' });
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'New task' }));
    expect(screen.getByRole('dialog', { name: 'New task' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Title'), 'Buy milk');
    await user.click(screen.getByRole('button', { name: 'Create task' }));

    expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ title: 'Buy milk' }));
    expect(toast).toHaveBeenCalledWith('Task created');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('stays open with the input kept when saving fails', async () => {
    mutateAsync.mockRejectedValue(new Error('boom'));
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'New task' }));
    await user.type(screen.getByLabelText('Title'), 'Buy milk');
    await user.click(screen.getByRole('button', { name: 'Create task' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Buy milk');
    expect(toast).not.toHaveBeenCalled();
  });

  it('pre-fills the defaults it is given', async () => {
    const user = setup({ defaults: { dueDate: '2026-12-05', categoryId: 'c1' } });
    await user.click(screen.getByRole('button', { name: 'New task' }));
    expect(screen.getByLabelText('Due date')).toHaveValue('2026-12-05');
    expect(screen.getByLabelText('Category')).toHaveValue('c1');
  });

  it('starts fresh each time it opens', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'New task' }));
    await user.type(screen.getByLabelText('Title'), 'Draft');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'New task' }));
    expect(screen.getByLabelText('Title')).toHaveValue('');
  });

  it('has an accessible name when it shows only the icon', () => {
    setup({ iconOnly: true });
    expect(screen.getByRole('button', { name: 'New task' })).toBeInTheDocument();
  });

  it('creates a category inline and uses it for the new task', async () => {
    createCategory.mockImplementation(async (input: { name: string }) => {
      const row = { id: 'c2', name: input.name };
      categories.push(row);
      return row;
    });
    mutateAsync.mockResolvedValue({ id: 't1' });
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'New task' }));
    await user.type(screen.getByLabelText('Title'), 'Groceries');
    await user.click(screen.getByRole('button', { name: 'New category' }));
    await user.type(screen.getByLabelText('New category name'), 'Errands{Enter}');

    expect(createCategory).toHaveBeenCalledWith({
      name: 'Errands',
      description: '',
      color: 'teal',
      icon: null,
    });
    expect(screen.getByLabelText('Category')).toHaveValue('c2');

    await user.click(screen.getByRole('button', { name: 'Create task' }));
    expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'c2' }));
  });

  describe('in a workspace shared with you', () => {
    it('starts in the first shared category, with no "No category" and no New category', async () => {
      const user = setup({}, false);
      await user.click(screen.getByRole('button', { name: 'New task' }));
      expect(screen.getByLabelText('Category')).toHaveValue('c1');
      expect(screen.queryByRole('option', { name: 'No category' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'New category' })).toBeNull();
    });

    it('creates the task in that category', async () => {
      mutateAsync.mockResolvedValue({ id: 't1' });
      const user = setup({}, false);
      await user.click(screen.getByRole('button', { name: 'New task' }));
      await user.type(screen.getByLabelText('Title'), 'Buy milk');
      await user.click(screen.getByRole('button', { name: 'Create task' }));
      expect(mutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Buy milk', categoryId: 'c1' }),
      );
    });
  });
});
