import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { LoadError, Skeleton } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { GENERIC_ERROR, isNetworkError } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { GuestNameForm } from './GuestNameForm';
import { TurnstileWidget } from './TurnstileWidget';
import { usePeekShareLink } from './usePeekShareLink';

const RETRY_ERROR = 'Please try again.';
const OFFLINE = "You're offline. Check your connection and try again.";

const message = (err: unknown) => (isNetworkError(err) ? OFFLINE : GENERIC_ERROR);

/** The link was turned off or replaced (between the peek and the join). */
class LinkGoneError extends Error {}

async function joinWorkspace(token: string, name: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('join_workspace', {
    p_token: token,
    p_display_name: name,
  });
  if (error?.code === 'P0002') throw new LinkGoneError();
  if (error) throw error;
  return data;
}

/** A returning guest's name from their earlier visit, if any. */
async function previousGuestName(userId: string): Promise<string | null> {
  const { data } = await getSupabase()
    .from('guest_sessions')
    .select('display_name')
    .eq('user_id', userId)
    .maybeSingle();
  return data?.display_name ?? null;
}

export function JoinPage() {
  const { token = '' } = useParams();
  const { status, user, isAnonymous, profile, profileLoading } = useAuth();
  const peek = usePeekShareLink(token);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Shown when joining straight away fails for another reason.
  const [autoError, setAutoError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [initialName, setInitialName] = useState('');
  // Bot-check token (single use) and a key to remount the widget for a fresh one.
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const pendingName = useRef<string | null>(null);
  const autoTried = useRef(false);
  // True while this page signs a new guest in, so the session that appears isn't auto-joined.
  const signingIn = useRef(false);

  const finish = useCallback(
    async (name: string) => {
      const workspaceId = await joinWorkspace(token, name);
      // Their workspace list now includes this one.
      await queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      navigate(`/w/${workspaceId}`, { replace: true });
    },
    [token, queryClient, navigate],
  );

  // Signed in already (account or returning guest): join without asking.
  useEffect(() => {
    if (!peek.data || status !== 'signedIn' || !user || autoTried.current || signingIn.current) {
      return;
    }
    if (!isAnonymous && profileLoading) return;
    autoTried.current = true;

    void (async () => {
      try {
        const name = isAnonymous
          ? await previousGuestName(user.id)
          : (profile?.display_name ?? user.email?.split('@')[0] ?? '').slice(0, 30);
        if (!name) {
          setShowForm(true);
          return;
        }
        await finish(name);
      } catch (err) {
        if (err instanceof LinkGoneError) setGone(true);
        else setAutoError(message(err));
      }
    })();
  }, [peek.data, status, user, isAnonymous, profile, profileLoading, finish]);

  async function join(name: string, captchaToken: string | null) {
    setBusy(true);
    setFormError(null);
    try {
      // A guest session left from an earlier try can join without a new sign-in.
      if (!user) {
        signingIn.current = true;
        const { error } = await getSupabase().auth.signInAnonymously({
          options: { captchaToken: captchaToken ?? undefined },
        });
        if (error) throw error;
      }
      await finish(name);
    } catch (err) {
      if (err instanceof LinkGoneError) return setGone(true);
      setFormError(isNetworkError(err) ? OFFLINE : RETRY_ERROR);
      // The bot-check token is used up: get a new one.
      setCaptcha(null);
      setCaptchaKey((k) => k + 1);
      setBusy(false);
    }
  }

  function submit(name: string) {
    setInitialName(name);
    // Keep the form up while signing in (the new session must not swap it for a spinner).
    setShowForm(true);
    if (user || captcha) return void join(name, captcha);
    // The invisible check hasn't finished yet: join as soon as it does.
    pendingName.current = name;
    setBusy(true);
  }

  function onCaptcha(value: string) {
    setCaptcha(value);
    const name = pendingName.current;
    if (name) {
      pendingName.current = null;
      void join(name, value);
    }
  }

  if (gone || peek.data === null) return <Navigate to="/revoked" replace />;
  if (peek.isError) {
    return (
      <Centered>
        <LoadError message="We couldn't check this link." onRetry={() => void peek.refetch()} />
      </Centered>
    );
  }
  if (autoError) {
    return (
      <Centered>
        <LoadError
          message={autoError}
          onRetry={() => {
            setAutoError(null);
            autoTried.current = false;
          }}
        />
      </Centered>
    );
  }

  const asksName = peek.data && status === 'signedOut' ? true : showForm;
  if (!peek.data || status === 'loading' || !asksName) {
    return (
      <Centered>
        <Skeleton rows={2} />
      </Centered>
    );
  }

  return (
    <>
      <GuestNameForm
        workspaceName={peek.data}
        initialName={initialName}
        submitting={busy}
        error={formError}
        signInTo={`/signin?next=${encodeURIComponent(`/join/${token}`)}`}
        onSubmit={submit}
      />
      {/* Only needed to create a new guest session. */}
      {!user ? (
        <div className="mx-auto -mt-6 w-full max-w-[420px] px-4">
          <TurnstileWidget
            key={captchaKey}
            onToken={onCaptcha}
            onExpire={() => setCaptcha(null)}
            onError={() => {
              pendingName.current = null;
              setBusy(false);
              setFormError(RETRY_ERROR);
            }}
          />
        </div>
      ) : null}
    </>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-[420px] px-4 py-16">{children}</div>;
}
