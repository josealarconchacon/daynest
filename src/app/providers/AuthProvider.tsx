import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';
import { AuthContext, profileQueryKey, type AuthContextValue, type Profile } from './authContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthContextValue['status']>('loading');
  const [sessionEnded, setSessionEnded] = useState(false);
  const signingOutHere = useRef(false);

  useEffect(() => {
    const supabase = getSupabase();
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setStatus(next ? 'signedIn' : 'signedOut');
      if (event === 'SIGNED_IN') setSessionEnded(false);
      if (event === 'SIGNED_OUT') {
        // Signed out somewhere other than this tab's button: expiry, revocation or another tab.
        setSessionEnded(!signingOutHere.current);
        signingOutHere.current = false;
        queryClient.clear();
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const user = session?.user ?? null;
  const isAnonymous = user?.is_anonymous ?? false;

  const profileQuery = useQuery({
    queryKey: profileQueryKey(user?.id ?? 'none'),
    enabled: !!user && !isAnonymous,
    queryFn: async (): Promise<Profile | null> => {
      if (!user) return null;
      const { data, error } = await getSupabase()
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const signUp = useCallback<AuthContextValue['signUp']>(
    async ({ displayName, email, password }) => {
      const { data, error } = await getSupabase().auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    [],
  );

  const signIn = useCallback<AuthContextValue['signIn']>(async ({ email, password }) => {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    signingOutHere.current = true;
    // Current device only (§5.3). Clears the stored session even if the network call fails.
    const { error } = await getSupabase().auth.signOut({ scope: 'local' });
    if (error) {
      signingOutHere.current = false;
      throw error;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user,
      isAnonymous,
      profile: profileQuery.data ?? null,
      profileLoading: profileQuery.isPending && profileQuery.fetchStatus !== 'idle',
      sessionEnded,
      signUp,
      signIn,
      signOut,
    }),
    [
      status,
      session,
      user,
      isAnonymous,
      profileQuery.data,
      profileQuery.isPending,
      profileQuery.fetchStatus,
      sessionEnded,
      signUp,
      signIn,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
