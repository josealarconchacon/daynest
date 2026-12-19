import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/app/providers/authContext';
import { SignUpPage } from './SignUpPage';

function renderSignUp(signUp: AuthContextValue['signUp'], path = '/signup') {
  const auth: AuthContextValue = {
    status: 'signedOut',
    session: null,
    user: null,
    isAnonymous: false,
    profile: null,
    profileLoading: false,
    sessionEnded: false,
    signUp,
    signIn: vi.fn(),
    signOut: vi.fn(),
  };
  const router = createMemoryRouter(
    [
      { path: '/signup', element: <SignUpPage /> },
      { path: '/app', element: <p>App home</p> },
      { path: '/join/:token', element: <p>Join page</p> },
      { path: '/signin', element: <p>Sign in page</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
}

async function fill(name: string, email: string, password: string) {
  const user = userEvent.setup();
  if (name) await user.type(screen.getByLabelText('Your name'), name);
  if (email) await user.type(screen.getByLabelText('Email'), email);
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('SignUpPage (§8.3.1)', () => {
  it('shows inline errors and does not submit invalid input', async () => {
    const signUp = vi.fn();
    renderSignUp(signUp);
    await fill('', 'nope', 'short');
    expect(screen.getByText('Enter your name.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(signUp).not.toHaveBeenCalled();
  });

  it('keeps name and email but clears the password when the email is taken', async () => {
    const signUp = vi.fn().mockRejectedValue({ code: 'user_already_exists' });
    renderSignUp(signUp);
    await fill('Maya Lopez', 'maya@example.com', 'correct horse');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists. Sign in instead.',
    );
    expect(screen.getByLabelText('Your name')).toHaveValue('Maya Lopez');
    expect(screen.getByLabelText('Email')).toHaveValue('maya@example.com');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('goes to the app after a successful sign-up', async () => {
    const signUp = vi.fn().mockResolvedValue({ needsConfirmation: false });
    renderSignUp(signUp);
    await fill('Maya Lopez', 'maya@example.com', 'correct horse');
    expect(signUp).toHaveBeenCalledWith({
      displayName: 'Maya Lopez',
      email: 'maya@example.com',
      password: 'correct horse',
    });
    expect(await screen.findByText('App home')).toBeInTheDocument();
  });

  it('asks the user to confirm their email when the project requires it', async () => {
    const signUp = vi.fn().mockResolvedValue({ needsConfirmation: true });
    renderSignUp(signUp);
    await fill('Maya Lopez', 'maya@example.com', 'correct horse');
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
  });

  it('returns to ?next= after creating the account (e.g. a share link)', async () => {
    renderSignUp(
      vi.fn().mockResolvedValue({ needsConfirmation: false }),
      '/signup?next=%2Fjoin%2Ftok-1',
    );
    await fill('Sam Reed', 'sam@example.com', 'correct horse');
    expect(await screen.findByText('Join page')).toBeInTheDocument();
  });

  it('ignores a ?next= that points off-site', async () => {
    renderSignUp(
      vi.fn().mockResolvedValue({ needsConfirmation: false }),
      '/signup?next=%2F%2Fevil.example',
    );
    await fill('Sam Reed', 'sam@example.com', 'correct horse');
    expect(await screen.findByText('App home')).toBeInTheDocument();
  });

  it('keeps ?next= on the Sign in link', () => {
    renderSignUp(vi.fn(), '/signup?next=%2Fjoin%2Ftok-1');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/signin?next=%2Fjoin%2Ftok-1',
    );
  });
});
