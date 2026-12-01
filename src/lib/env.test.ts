import { readEnv } from './env';

describe('readEnv', () => {
  it('accepts valid values', () => {
    expect(
      readEnv({
        VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
        VITE_SUPABASE_ANON_KEY: 'k',
        VITE_TURNSTILE_SITE_KEY: 't',
        VITE_APP_URL: 'http://localhost:5173',
      }).VITE_APP_URL,
    ).toBe('http://localhost:5173');
  });

  it('throws a readable error when values are missing', () => {
    expect(() => readEnv({})).toThrow(/Copy \.env\.example/);
  });
});
