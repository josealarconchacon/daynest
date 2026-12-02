import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button, FormError, Input } from '@/components';
import { getSupabase } from '@/lib/supabase';
import { authErrorMessage } from '@/lib/errors';
import { AuthCard, textLink } from './AuthCard';
import { forgotPasswordSchema, validate } from './schema';

/** Forgot password: always shows the same confirmation, so it never reveals if an email has an account. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const result = validate(forgotPasswordSchema, { email });
    if (result.errors) {
      setError(result.errors.email);
      return;
    }
    setError(undefined);
    setSubmitting(true);
    const { error: err } = await getSupabase().auth.resetPasswordForEmail(result.data.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSubmitting(false);
    if (err) setFormError(authErrorMessage('forgotPassword', err));
    else setSentTo(result.data.email);
  }

  const backToSignIn = (
    <Link to="/signin" className={textLink}>
      Back to sign in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthCard title="Check your email" footer={backToSignIn}>
        <p className="text-text-2">
          If <span className="font-medium text-text">{sentTo}</span> has a Daynest account, we sent
          it a link to choose a new password. The link works for one hour.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter your email and we'll send you a link to choose a new one."
      footer={backToSignIn}
    >
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormError message={formError} />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
          disabled={submitting}
          autoFocus
        />
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Send reset link
        </Button>
      </form>
    </AuthCard>
  );
}
