import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CategoryForm } from './CategoryForm';
import type { CategoryInput } from './schema';
import type { Category } from './useCategories';

const home = { id: 'c1', name: 'Home' } as Category;

function setup(
  onSubmit: (input: CategoryInput) => Promise<void> = vi.fn().mockResolvedValue(undefined),
) {
  render(
    <CategoryForm
      initial={{ name: '', description: '', color: 'slate', icon: null }}
      categories={[home]}
      submitLabel="Create category"
      onSubmit={onSubmit}
      onCancel={vi.fn()}
    />,
  );
  return { user: userEvent.setup(), onSubmit };
}

describe('CategoryForm (§8.3.7)', () => {
  it('requires a name', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('button', { name: 'Create category' }));
    expect(screen.getByText('Enter a category name.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a duplicate name instantly, ignoring case and spaces', async () => {
    const { user, onSubmit } = setup();
    await user.type(screen.getByLabelText('Name'), ' home ');
    await user.click(screen.getByRole('button', { name: 'Create category' }));
    expect(
      screen.getByText('There is already a category called "home" in this workspace.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits trimmed values with the chosen color and icon', async () => {
    const { user, onSubmit } = setup();
    await user.type(screen.getByLabelText('Name'), '  Gym ');
    await user.type(screen.getByLabelText('Description (optional)'), 'Workouts');
    await user.click(screen.getByRole('radio', { name: 'Green' }));
    await user.click(screen.getByRole('radio', { name: 'Fitness' }));
    await user.click(screen.getByRole('button', { name: 'Create category' }));
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Gym',
      description: 'Workouts',
      color: 'green',
      icon: 'dumbbell',
    });
  });

  it('shows the server duplicate error on the name field and keeps the input', async () => {
    // Someone else created "Gym" after this form loaded: only the database index catches it.
    const { user } = setup(vi.fn().mockRejectedValue({ code: '23505' }));
    await user.type(screen.getByLabelText('Name'), 'Gym');
    await user.click(screen.getByRole('button', { name: 'Create category' }));
    expect(
      await screen.findByText('There is already a category called "Gym" in this workspace.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Gym');
    expect(screen.getByRole('button', { name: 'Create category' })).toBeEnabled();
  });

  it('shows other failures as a form error', async () => {
    const { user } = setup(vi.fn().mockRejectedValue({ code: '42501' }));
    await user.type(screen.getByLabelText('Name'), 'Gym');
    await user.click(screen.getByRole('button', { name: 'Create category' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You no longer have access to this workspace.',
    );
  });
});
