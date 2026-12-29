import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Input } from '@/components';
import { profileQueryKey, useAuth } from '@/app/providers/authContext';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { GENERIC_ERROR, OFFLINE_ERROR, isNetworkError } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { textLink } from '@/features/auth/AuthCard';

const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter your name.')
  .max(50, 'Use 50 characters or fewer.');

const card = 'rounded-lg border border-border bg-surface p-5 sm:p-6';
const cardTitle = 'font-display text-[17px] leading-[1.3] font-semibold';

/**
 * Account section is for registered users only; the workspace section's
 * rename and sharing controls are owner-only
 */
export function SettingsPage() {
  const { user, profile, isAnonymous, signOut } = useAuth();
  const { workspace, isOwner } = useWorkspace();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function onSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/signin', { replace: true });
    } catch {
      setSigningOut(false);
      toast.error(GENERIC_ERROR);
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-[28px] leading-[1.2] font-semibold lg:text-[30px]">
        Settings
      </h1>

      {!isAnonymous && profile && user ? (
        <section className={card} aria-labelledby="settings-account">
          <h2 id="settings-account" className={cardTitle}>
            Account
          </h2>
          <div className="mt-4 flex flex-col gap-5">
            <DisplayNameForm
              key={profile.display_name}
              userId={user.id}
              initial={profile.display_name}
            />
            <dl className="flex flex-col gap-1">
              <dt className="text-sm font-medium">Email</dt>
              <dd className="text-text-2">{user.email}</dd>
            </dl>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">Password</span>
              <Link to="/reset-password" className={`${textLink} self-start`}>
                Change password
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <section className={card} aria-labelledby="settings-workspace">
        <h2 id="settings-workspace" className={cardTitle}>
          Workspace
        </h2>
        <dl className="mt-4 flex flex-col gap-1">
          <dt className="text-sm font-medium">Name</dt>
          <dd className="text-text-2">{workspace.name}</dd>
        </dl>
        <p className="mt-3 text-sm text-muted">
          {isOwner ? 'You own this workspace.' : 'You joined this workspace through a shared link.'}
        </p>
        {/* Phones have no sidebar: Activity is reached from here. */}
        {isOwner ? (
          <Link to={`/w/${workspace.id}/activity`} className={`${textLink} mt-3 inline-block`}>
            View activity
          </Link>
        ) : null}
      </section>

      <div>
        <Button
          variant="secondary"
          icon={<LogOut className="size-4" />}
          loading={signingOut}
          onClick={onSignOut}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}

function DisplayNameForm({ userId, initial }: { userId: string; initial: string }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const dirty = value.trim() !== initial;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = displayNameSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    setSaving(true);
    const { error: err } = await getSupabase()
      .from('profiles')
      .update({ display_name: parsed.data })
      .eq('id', userId);
    setSaving(false);
    if (err) {
      toast.error(isNetworkError(err) ? OFFLINE_ERROR : GENERIC_ERROR);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: profileQueryKey(userId) });
    toast('Name updated');
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <Input
          label="Your name"
          autoComplete="name"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={error}
          maxLength={50}
        />
      </div>
      <Button type="submit" variant="secondary" loading={saving} disabled={!dirty}>
        Save
      </Button>
    </form>
  );
}
