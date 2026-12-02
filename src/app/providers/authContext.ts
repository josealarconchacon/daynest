import { createContext, useContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { Tables } from '@/lib/database.types';

export type Profile = Tables<'profiles'>;

export const profileQueryKey = (userId: string) => ['profile', userId] as const;

export interface AuthContextValue {
  /** 'loading' until the stored session has been checked (§8.3.16: never flash the sign-in form). */
  status: 'loading' | 'signedIn' | 'signedOut';
  session: Session | null;
  user: User | null;
  isAnonymous: boolean;
  /** Registered users only; null for guests and while loading. */
  profile: Profile | null;
  /** True while a registered user's profile is being fetched. */
  profileLoading: boolean;
  /** True when a session ended without the user signing out here (expiry, revocation, other tab). */
  sessionEnded: boolean;
  /** Resolves `needsConfirmation: true` when the project requires email confirmation (no session yet). */
  signUp(input: {
    displayName: string;
    email: string;
    password: string;
  }): Promise<{ needsConfirmation: boolean }>;
  signIn(input: { email: string; password: string }): Promise<void>;
  signOut(): Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
