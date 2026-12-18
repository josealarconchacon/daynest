import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { GuestNameForm } from './GuestNameForm';

function setup(props: Partial<Parameters<typeof GuestNameForm>[0]> = {}) {
  const onSubmit = vi.fn();
  render(
    <MemoryRouter>
      <GuestNameForm
        workspaceName="Maya's workspace"
        signInTo="/signin?next=%2Fjoin%2Ftok"
        onSubmit={onSubmit}
        {...props}
      />
    </MemoryRouter>,
  );
  return { onSubmit, user: userEvent.setup() };
}

const nameInput = () => screen.getByLabelText('Display name');

describe('GuestNameForm', () => {
  it('names the workspace and focuses the name field', () => {
    setup();
    expect(
      screen.getByRole('heading', { name: "You're invited to Maya's workspace" }),
    ).toBeInTheDocument();
    expect(nameInput()).toHaveFocus();
  });

  it('joins with the trimmed name', async () => {
    const { onSubmit, user } = setup();
    await user.type(nameInput(), '  Gus  ');
    await user.click(screen.getByRole('button', { name: 'Join' }));
    expect(onSubmit).toHaveBeenCalledWith('Gus');
  });

  it('asks for a name when it is blank', async () => {
    const { onSubmit, user } = setup();
    await user.type(nameInput(), '   ');
    await user.click(screen.getByRole('button', { name: 'Join' }));
    expect(screen.getByText('Enter a name.')).toBeInTheDocument();
    expect(nameInput()).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('stops typing at 30 characters', async () => {
    const { user } = setup();
    await user.type(nameInput(), 'a'.repeat(35));
    expect(nameInput()).toHaveValue('a'.repeat(30));
  });

  it('fills in a returning guest’s previous name', () => {
    setup({ initialName: 'Gus' });
    expect(nameInput()).toHaveValue('Gus');
  });

  it('shows a form error and disables the form while joining', () => {
    setup({ error: 'Please try again.', submitting: true });
    expect(screen.getByRole('alert')).toHaveTextContent('Please try again.');
    expect(nameInput()).toBeDisabled();
  });

  it('links people with an account to sign in', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/signin?next=%2Fjoin%2Ftok',
    );
  });
});
