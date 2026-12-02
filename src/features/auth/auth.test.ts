import { describe, expect, it } from 'vitest';
import { authErrorMessage } from '@/lib/errors';
import { safeNextPath } from './safeNextPath';
import { signInSchema, signUpSchema, validate } from './schema';

describe('sign-up validation (§8.3.1)', () => {
  it('accepts a valid form and trims the name', () => {
    const r = validate(signUpSchema, {
      displayName: '  Maya Lopez ',
      email: 'maya@example.com',
      password: '12345678',
    });
    expect(r.errors).toBeNull();
    expect(r.data?.displayName).toBe('Maya Lopez');
  });

  it('reports one message per invalid field', () => {
    const r = validate(signUpSchema, {
      displayName: '   ',
      email: 'not-an-email',
      password: '1234567',
    });
    expect(r.errors).toEqual({
      displayName: 'Enter your name.',
      email: 'Enter a valid email address.',
      password: 'Use at least 8 characters.',
    });
  });

  it('caps names at 50 characters', () => {
    const r = validate(signUpSchema, {
      displayName: 'x'.repeat(51),
      email: 'a@b.co',
      password: '12345678',
    });
    expect(r.errors?.displayName).toBe('Use 50 characters or fewer.');
  });
});

describe('sign-in validation (§8.3.2)', () => {
  it('requires a password but not a minimum length', () => {
    expect(validate(signInSchema, { email: 'a@b.co', password: '' }).errors).toEqual({
      password: 'Enter your password.',
    });
    expect(validate(signInSchema, { email: 'a@b.co', password: 'x' }).errors).toBeNull();
  });
});

describe('authErrorMessage', () => {
  it('never says which credential was wrong', () => {
    expect(authErrorMessage('signIn', { code: 'invalid_credentials' })).toBe(
      'Email or password is incorrect.',
    );
  });

  it('explains an existing account on sign-up', () => {
    expect(authErrorMessage('signUp', { code: 'user_already_exists' })).toBe(
      'An account with this email already exists. Sign in instead.',
    );
  });

  it('detects network failures', () => {
    const err = new TypeError('Failed to fetch');
    expect(authErrorMessage('signIn', err)).toMatch(/offline/);
  });

  it('falls back to a generic message', () => {
    expect(authErrorMessage('signUp', { code: 'unexpected' })).toBe(
      'Something went wrong. Please try again.',
    );
  });
});

describe('safeNextPath', () => {
  it.each([
    [null, '/app'],
    ['', '/app'],
    ['/w/123/today?q=milk', '/w/123/today?q=milk'],
    ['https://evil.example', '/app'],
    ['//evil.example', '/app'],
    ['/\\evil.example', '/app'],
  ])('%s → %s', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});
