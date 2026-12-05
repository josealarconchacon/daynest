import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { DeleteCategoryForm } from './DeleteCategoryForm';
import { deleteButtonLabel, deletedToast } from './deleteCopy';
import type { Category } from './useCategories';

const mutateAsync = vi.fn();
let taskCount = 0;

// Replace only the network hooks.
vi.mock('./useCategories', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./useCategories')>()),
  useCategoryTaskCount: () => ({ isPending: false, isError: false, data: taskCount }),
  useDeleteCategory: () => ({ mutateAsync, isPending: false }),
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

const home = { id: 'c1', name: 'Home' } as Category;

function setup(tasks: number) {
  taskCount = tasks;
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeleteCategoryForm workspaceId="ws1" category={home} onClose={onClose} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), onClose };
}

beforeEach(() => {
  mutateAsync.mockReset();
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe('DeleteCategoryForm (§8.3.9)', () => {
  it('with no tasks, is a simple confirm', async () => {
    mutateAsync.mockResolvedValue(0);
    const { user, onClose } = setup(0);
    expect(screen.getByText(/This can't be undone/)).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete category' }));
    expect(mutateAsync).toHaveBeenCalledWith({ id: 'c1', mode: 'unassign' });
    expect(toast).toHaveBeenCalledWith('Category deleted');
    expect(onClose).toHaveBeenCalled();
  });

  it('with tasks, defaults to keeping them', async () => {
    mutateAsync.mockResolvedValue(3);
    const { user } = setup(3);
    expect(screen.getByText(/has 3 tasks/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Keep the tasks/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Delete category' }));
    expect(mutateAsync).toHaveBeenCalledWith({ id: 'c1', mode: 'unassign' });
    expect(toast).toHaveBeenCalledWith('Category deleted. 3 tasks moved to No category');
  });

  it('says on the button when tasks will be deleted too', async () => {
    mutateAsync.mockResolvedValue(3);
    const { user } = setup(3);
    await user.click(screen.getByRole('radio', { name: /Delete the tasks too/ }));
    await user.click(screen.getByRole('button', { name: 'Delete category and 3 tasks' }));
    expect(mutateAsync).toHaveBeenCalledWith({ id: 'c1', mode: 'delete_tasks' });
    expect(toast).toHaveBeenCalledWith('Deleted the category and 3 tasks');
  });

  it('closes with a message when someone else already deleted it', async () => {
    mutateAsync.mockRejectedValue({ code: 'P0002', message: 'not_found' });
    const { user, onClose } = setup(0);
    await user.click(screen.getByRole('button', { name: 'Delete category' }));
    expect(toast.error).toHaveBeenCalledWith('This category was already deleted.');
    expect(onClose).toHaveBeenCalled();
  });

  it('stays open with an error when the delete fails', async () => {
    mutateAsync.mockRejectedValue(new TypeError('Failed to fetch'));
    const { user, onClose } = setup(2);
    await user.click(screen.getByRole('button', { name: 'Delete category' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("You're offline.");
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('delete copy', () => {
  it('uses singular and plural correctly', () => {
    expect(deletedToast('unassign', 1)).toBe('Category deleted. 1 task moved to No category');
    expect(deletedToast('delete_tasks', 1)).toBe('Deleted the category and 1 task');
    expect(deleteButtonLabel('delete_tasks', 1)).toBe('Delete category and 1 task');
  });

  it('keeps it simple when there were no tasks', () => {
    expect(deletedToast('delete_tasks', 0)).toBe('Category deleted');
    expect(deleteButtonLabel('delete_tasks', 0)).toBe('Delete category');
  });
});
