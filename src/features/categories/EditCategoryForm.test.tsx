import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { EditCategoryForm } from './EditCategoryForm';
import { CategoryConflictError, type Category } from './useCategories';

const mutateAsync = vi.fn();

// Replace only the network hook; CategoryConflictError and types stay real.
vi.mock('./useCategories', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./useCategories')>()),
  useUpdateCategory: () => ({ mutateAsync }),
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

const home: Category = {
  id: 'c1',
  workspace_id: 'ws1',
  name: 'Home',
  description: '',
  color: 'green',
  icon: 'home',
  position: 1024,
  version: 3,
  created_by: 'u1',
  updated_by: 'u1',
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
};
const work: Category = { ...home, id: 'c2', name: 'Work', position: 2048 };

function setup() {
  const onClose = vi.fn();
  render(
    <EditCategoryForm
      workspaceId="ws1"
      category={home}
      categories={[home, work]}
      onClose={onClose}
    />,
  );
  return { user: userEvent.setup(), onClose };
}

async function rename(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.clear(screen.getByLabelText('Name'));
  await user.type(screen.getByLabelText('Name'), name);
}

beforeEach(() => {
  mutateAsync.mockReset();
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe('EditCategoryForm (§5.6, §8.3.8)', () => {
  it('starts from the saved values', () => {
    setup();
    expect(screen.getByLabelText('Name')).toHaveValue('Home');
    expect(screen.getByRole('radio', { name: 'Green' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Home' })).toBeChecked();
  });

  it('closes without saving when nothing changed', async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('saves against the version the user started from', async () => {
    mutateAsync.mockResolvedValue({ ...home, name: 'Household', version: 4 });
    const { user, onClose } = setup();
    await rename(user, 'Household');
    await user.click(screen.getByRole('radio', { name: 'Blue' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(mutateAsync).toHaveBeenCalledWith({
      id: 'c1',
      baseVersion: 3,
      input: { name: 'Household', description: '', color: 'blue', icon: 'home' },
    });
    expect(toast).toHaveBeenCalledWith('Category updated');
    expect(onClose).toHaveBeenCalled();
  });

  it('allows keeping its own name but not taking another category’s', async () => {
    const { user } = setup();
    await rename(user, 'work');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      screen.getByText('There is already a category called "work" in this workspace.'),
    ).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('on a conflict keeps the user’s input, explains, and re-saves against the latest version', async () => {
    const latest = { ...home, name: 'Chores', version: 5 };
    mutateAsync.mockRejectedValueOnce(new CategoryConflictError(latest));
    const { user, onClose } = setup();

    await rename(user, 'Household');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Someone else changed this category while you were editing. It\'s now saved as "Chores".',
    );
    expect(screen.getByLabelText('Name')).toHaveValue('Household');
    expect(onClose).not.toHaveBeenCalled();

    // Second save is a deliberate overwrite of version 5.
    mutateAsync.mockResolvedValueOnce({ ...latest, name: 'Household', version: 6 });
    await user.click(screen.getByRole('button', { name: 'Save my version' }));
    expect(mutateAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'c1', baseVersion: 5 }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('closes and says so when the category was deleted meanwhile', async () => {
    mutateAsync.mockRejectedValue(new CategoryConflictError(null));
    const { user, onClose } = setup();
    await rename(user, 'Household');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(toast.error).toHaveBeenCalledWith('Someone else deleted this category.');
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the form open with an error when saving fails', async () => {
    mutateAsync.mockRejectedValue(new TypeError('Failed to fetch'));
    const { user, onClose } = setup();
    await rename(user, 'Household');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("You're offline.");
    expect(screen.getByLabelText('Name')).toHaveValue('Household');
    expect(onClose).not.toHaveBeenCalled();
  });
});
