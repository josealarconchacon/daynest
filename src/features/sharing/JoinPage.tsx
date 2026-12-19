import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { LoadError, Skeleton } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { AuthCard } from '@/features/auth/AuthCard';
import { GENERIC_ERROR, isNetworkError } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { cn } from '@/lib/cn';
import { usePeekShareLink } from './usePeekShareLink';

// Links that look like the large buttons.
const linkButton =
  'inline-flex h-12 items-center justify-center rounded-sm text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

/** The link was turned off or replaced (between the check and the join). */
class LinkGoneError extends Error {}

/** Joins the link's category; returns where it lives so the app can open it. */
async function joinCategory(token: string): Promise<{ workspaceId: string; categoryId: string }> {
  const supabase = getSupabase();
  const { data: categoryId, error } = await supabase.rpc('join_category', { p_token: token });
  if (error?.code === 'P0002') throw new LinkGoneError();
  if (error) throw error;
  const { data: category, error: readError } = await supabase
    .from('categories')
    .select('workspace_id')
    .eq('id', categoryId)
    .single();
  if (readError) throw readError;
  return { workspaceId: category.workspace_id, categoryId };
}

/**
 * /join/:token (§8.3.11, accounts only). Checks the link, then:
 * - signed in with an account → joins and opens the category in the owner's workspace;
 * - otherwise → "Maya shared Home with you" with Create account / Sign in, which come back here.
 * The workspace URL replaces this one, so the token leaves the address bar.
 */
export function JoinPage() {
  const { token = '' } = useParams();
  const { status, isAnonymous } = useAuth();
  const peek = usePeekShareLink(token);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [gone, setGone] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  // Bumped by Try again; each attempt joins once (StrictMode runs effects twice).
  const [attempt, setAttempt] = useState(0);
  const joinedFor = useRef<number | null>(null);

  const hasAccount = status === 'signedIn' && !isAnonymous;

  useEffect(() => {
    if (!peek.data || !hasAccount || joinedFor.current === attempt) return;
    joinedFor.current = attempt;
    void (async () => {
      try {
        const { workspaceId, categoryId } = await joinCategory(token);
        // Their workspace list now includes the owner's workspace.
        await queryClient.invalidateQueries({ queryKey: ['workspaces'] });
        navigate(`/w/${workspaceId}/c/${categoryId}`, { replace: true });
      } catch (err) {
        if (err instanceof LinkGoneError) return setGone(true);
        setJoinError(
          isNetworkError(err)
            ? "You're offline. Check your connection and try again."
            : GENERIC_ERROR,
        );
      }
    })();
  }, [peek.data, hasAccount, token, queryClient, navigate, attempt]);

  if (gone || peek.data === null) return <Navigate to="/revoked" replace />;
  if (peek.isError || joinError) {
    return (
      <Centered>
        <LoadError
          message={joinError ?? "We couldn't check this link."}
          onRetry={() => {
            if (joinError) {
              setJoinError(null);
              setAttempt((n) => n + 1);
            } else {
              void peek.refetch();
            }
          }}
        />
      </Centered>
    );
  }
  if (!peek.data || status === 'loading' || hasAccount) {
    return (
      <Centered>
        <Skeleton rows={2} />
      </Centered>
    );
  }

  // Signed out (or an old guest session): an account is needed to join.
  const next = encodeURIComponent(`/join/${token}`);
  const { ownerName, categoryName } = peek.data;
  return (
    <AuthCard
      title={`${ownerName} shared ${categoryName} with you`}
      subtitle={`Create a free account or sign in to open it. You'll see ${categoryName}'s tasks and can add and edit them.`}
    >
      <div className="flex flex-col gap-3">
        <Link
          to={`/signup?next=${next}`}
          className={cn(linkButton, 'bg-accent text-white hover:bg-accent-hover')}
        >
          Create account
        </Link>
        <Link
          to={`/signin?next=${next}`}
          className={cn(linkButton, 'border border-border-strong bg-surface hover:bg-hover')}
        >
          Sign in
        </Link>
      </div>
    </AuthCard>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-[420px] px-4 py-16">{children}</div>;
}
