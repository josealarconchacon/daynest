import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { EditTaskDialog } from './EditTaskDialog';
import { TaskConflictError, TaskDeletedError } from './useTaskMutations';
import type { Task } from './useTasks';

const mutateAsync = vi.fn();
const deleteMutate = vi.fn();

// Keep the real error classes; replace only the save.
vi.mock('./useTaskMutations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./useTaskMutations')>()),
  useUpdateTask: () => ({ mutateAsync }),
  useDeleteTask: () => ({ mutate: deleteMutate }),
}));
vi.mock('@/features/categories/useCategories', () => ({
  useCategories: () => ({ data: [{ id: 'c1', name: 'Home' }] }),
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

const task = {
  id: 't1',
  title: 'Dentist',
  description: '',
  category_id: 'c1',
  priority: 'high',
  status: 'in_progress',
  due_date: '2026-12-06',
  due_time: '15:30:00',
  version: 3,
} as Task;

function setup() {
  const onClose = vi.fn();
  render(
    <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner: true }}>
      <EditTaskDialog task={task} onClose={onClose} />
    </WorkspaceContext.Provider>,
  );
  return { onClose, user: userEvent.setup() };
}

/** Changes the title and saves. */
async function rename(user: ReturnType<typeof userEvent.setup>) {
  await user.clear(screen.getByLabelText('Title'));
  await user.type(screen.getByLabelText('Title'), 'Dentist at 4');
  await user.click(screen.getByRole('button', { name: 'Save changes' }));
}

beforeEach(() => {
  mutateAsync.mockReset();
  deleteMutate.mockReset();
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe('EditTaskDialog (§8.3.4)', () => {
  it('opens pre-filled, including the status', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Edit task' })).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Dentist');
    expect(screen.getByLabelText('Category')).toHaveValue('c1');
    expect(screen.getByLabelText('Status')).toHaveValue('in_progress');
    expect(screen.getByLabelText('Time (optional)')).toHaveValue('15:30');
  });

  it('saves against the task it was opened with, then closes', async () => {
    mutateAsync.mockResolvedValue({ ...task, title: 'Dentist at 4' });
    const { onClose, user } = setup();
    await rename(user);
    expect(mutateAsync).toHaveBeenCalledWith({
      task,
      input: expect.objectContaining({ title: 'Dentist at 4', status: 'in_progress' }),
    });
    expect(toast).toHaveBeenCalledWith('Task saved');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes with a message if someone deleted the task', async () => {
    mutateAsync.mockRejectedValue(new TaskDeletedError());
    const { onClose, user } = setup();
    await rename(user);
    expect(toast.error).toHaveBeenCalledWith('Someone else deleted this task.');
    expect(onClose).toHaveBeenCalledOnce();
  });

  describe('when someone else saved first', () => {
    const latest = { ...task, title: 'Dentist moved', version: 4 } as Task;
    const conflictFirst = () => mutateAsync.mockRejectedValueOnce(new TaskConflictError(latest));

    it('shows the Conflict dialog and keeps the edit form', async () => {
      conflictFirst();
      const { onClose, user } = setup();
      await rename(user);
      expect(screen.getByRole('dialog', { name: 'This task just changed' })).toBeInTheDocument();
      expect(screen.getByText('Dentist moved')).toBeInTheDocument();
      expect(screen.getByText('Dentist at 4')).toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('Review latest version loads their task into the form', async () => {
      conflictFirst();
      const { user } = setup();
      await rename(user);
      await user.click(screen.getByRole('button', { name: 'Review latest version' }));
      expect(screen.queryByRole('dialog', { name: 'This task just changed' })).toBeNull();
      expect(screen.getByLabelText('Title')).toHaveValue('Dentist moved');

      // The next save is checked against their version.
      mutateAsync.mockResolvedValueOnce(latest);
      await user.click(screen.getByRole('button', { name: 'Save changes' }));
      expect(mutateAsync).toHaveBeenLastCalledWith(expect.objectContaining({ task: latest }));
    });

    it('Save my version saves what was typed over their task', async () => {
      conflictFirst();
      mutateAsync.mockResolvedValueOnce({ ...latest, title: 'Dentist at 4', version: 5 });
      const { onClose, user } = setup();
      await rename(user);
      await user.click(screen.getByRole('button', { name: 'Save my version' }));
      expect(mutateAsync).toHaveBeenLastCalledWith({
        task: latest,
        input: expect.objectContaining({ title: 'Dentist at 4' }),
      });
      expect(toast).toHaveBeenCalledWith('Task saved');
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it('Delete task deletes at once and closes (no confirm step)', async () => {
    const { onClose, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    expect(deleteMutate).toHaveBeenCalledWith(task);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('Cancel closes without saving', async () => {
    const { onClose, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
