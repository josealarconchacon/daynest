import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button, Input } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { getSupabase } from '@/lib/supabase';
import { authErrorMessage } from '@/lib/errors';
import { AuthCard, FormError, textLink } from './AuthCard';
import { resetPasswordSchema, validate } from './schema';

/**
 * Password reset. The emailed link signs the user in with a recovery session
 * (supabase-js reads it from the URL); without one, the link has expired or was already used.
 * Signed-in users can also reach this page from Settings to change their password.
 */
export function ResetPasswordPage() {
  const { status, isAnonymous } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'loading') return null;

  if (status === 'signedOut' || isAnonymous) {
    return (
      <AuthCard
        title="This link has expired"
        subtitle="Password reset links work once, for one hour. Request a new one to continue."
        footer={
          <Link to="/signin" className={textLink}>
            Back to sign in
          </Link>
        }
      >
        <Link
          to="/forgot-password"
          className="flex h-12 w-full items-center justify-center rounded-md bg-accent font-medium text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Send a new link
        </Link>
      </AuthCard>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const result = validate(resetPasswordSchema, { password });
    if (result.errors) {
      setError(result.errors.password);
      return;
    }
    setError(undefined);
    setSubmitting(true);
    const supabase = getSupabase();
    const { error: err } = await supabase.auth.updateUser({ password: result.data.password });
    if (err) {
      setSubmitting(false);
      setFormError(authErrorMessage('resetPassword', err));
      return;
    }
    // Sign out every other device; this one stays signed in (§5.3).
    await supabase.auth.signOut({ scope: 'others' });
    toast('Password updated');
    navigate('/app', { replace: true });
  }

  return (
    <AuthCard title="Choose a new password" subtitle="Other devices will be signed out.">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormError message={formError} />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
          hint="At least 8 characters."
          disabled={submitting}
          autoFocus
        />
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}
