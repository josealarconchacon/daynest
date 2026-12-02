/** Maps Supabase / Postgres errors to the plain user messages in §8.2 and §8.3.1–2. */

export const GENERIC_ERROR = 'Something went wrong. Please try again.';
export const OFFLINE_ERROR = "You're offline. That change wasn't saved.";

interface ErrorLike {
  code?: string;
  message?: string;
  name?: string;
  status?: number;
}

function asErrorLike(error: unknown): ErrorLike {
  return typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
}

export function isNetworkError(error: unknown): boolean {
  const e = asErrorLike(error);
  return (
    (e.name === 'TypeError' && /fetch/i.test(e.message ?? '')) ||
    e.name === 'AuthRetryableFetchError' ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  );
}

export type AuthAction = 'signUp' | 'signIn' | 'forgotPassword' | 'resetPassword';

/** Auth errors never reveal which part of a credential was wrong (§8.3.2). */
export function authErrorMessage(action: AuthAction, error: unknown): string {
  if (isNetworkError(error)) return "You're offline. Check your connection and try again.";
  const { code, message = '' } = asErrorLike(error);

  if (
    action === 'signUp' &&
    (code === 'user_already_exists' || /already registered/i.test(message))
  ) {
    return 'An account with this email already exists. Sign in instead.';
  }
  if (action === 'signIn' && (code === 'invalid_credentials' || /invalid login/i.test(message))) {
    return 'Email or password is incorrect.';
  }
  if (code === 'weak_password') return 'Choose a stronger password: at least 8 characters.';
  if (code === 'same_password') return 'Choose a password you haven’t used here before.';
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    /rate limit/i.test(message)
  ) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  return GENERIC_ERROR;
}
