import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/app/providers/authContext';
import { SignInPage } from './SignInPage';

function renderSignIn(path: string, signIn: AuthContextValue['signIn'] = vi.fn()) {
  const auth: AuthContextValue = {
    status: 'signedOut',
    session: null,
    user: null,
    isAnonymous: false,
    profile: null,
    profileLoading: false,
    sessionEnded: false,
    signUp: vi.fn(),
    signIn,
    signOut: vi.fn(),
  };
  const router = createMemoryRouter(
    [
      { path: '/signin', element: <SignInPage /> },
      { path: '/app', element: <p>App home</p> },
      { path: '/join/:token', element: <p>Join page</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
}

describe('SignInPage', () => {
  it('returns to ?next= after signing in (e.g. a share link)', async () => {
    renderSignIn('/signin?next=%2Fjoin%2Ftok-1', vi.fn().mockResolvedValue(undefined));
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'sam@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Join page')).toBeInTheDocument();
  });

  it('keeps ?next= on the Create an account link', () => {
    renderSignIn('/signin?next=%2Fjoin%2Ftok-1');
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/signup?next=%2Fjoin%2Ftok-1',
    );
  });

  it('links plainly to sign-up without a next', () => {
    renderSignIn('/signin');
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/signup',
    );
  });
});
