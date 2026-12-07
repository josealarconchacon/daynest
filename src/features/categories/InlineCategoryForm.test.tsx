import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InlineCategoryForm } from './InlineCategoryForm';

function setup(onCreate = vi.fn<(name: string) => Promise<void>>().mockResolvedValue(undefined)) {
  const onCancel = vi.fn();
  render(
    <InlineCategoryForm
      categories={[{ id: 'c1', name: 'Home' }]}
      onCreate={onCreate}
      onCancel={onCancel}
    />,
  );
  return {
    onCreate,
    onCancel,
    input: screen.getByLabelText('New category name'),
    user: userEvent.setup(),
  };
}

describe('InlineCategoryForm', () => {
  it('Enter creates the category with the trimmed name', async () => {
    const { onCreate, input, user } = setup();
    expect(input).toHaveFocus();
    await user.type(input, '  Errands {Enter}');
    expect(onCreate).toHaveBeenCalledWith('Errands');
  });

  it('Add category does the same', async () => {
    const { onCreate, input, user } = setup();
    await user.type(input, 'Errands');
    await user.click(screen.getByRole('button', { name: 'Add category' }));
    expect(onCreate).toHaveBeenCalledWith('Errands');
  });

  it('needs a name', async () => {
    const { onCreate, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Add category' }));
    expect(screen.getByText('Enter a category name.')).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('rejects a name that already exists, in any case', async () => {
    const { onCreate, input, user } = setup();
    await user.type(input, 'home{Enter}');
    expect(
      screen.getByText('There is already a category called "home" in this workspace.'),
    ).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('keeps the name and shows why when saving fails', async () => {
    const { input, user } = setup(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await user.type(input, 'Errands{Enter}');
    expect(await screen.findByText(/You're offline/)).toBeInTheDocument();
    expect(input).toHaveValue('Errands');
    expect(input).toBeEnabled();
  });

  it('Cancel closes without saving', async () => {
    const { onCreate, onCancel, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onCreate).not.toHaveBeenCalled();
  });
});
