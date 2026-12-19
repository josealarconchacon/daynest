import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button, FormError, Input } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { authErrorMessage } from '@/lib/errors';
import { AuthCard, textLink } from './AuthCard';
import { safeNextPath } from './safeNextPath';
import { signUpSchema, validate, type FieldErrors } from './schema';

type Values = { displayName: string; email: string; password: string };

/**
 * Sign up. On success the DB trigger has already created the empty workspace.
 * Returns to `?next=` afterwards (e.g. a share link), like sign-in.
 */
export function SignUpPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  // Keeps `next` when switching to sign-in.
  const signInTo = next ? `/signin?next=${encodeURIComponent(next)}` : '/signin';
  const [values, setValues] = useState<Values>({ displayName: '', email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmEmailFor, setConfirmEmailFor] = useState<string | null>(null);

  const set = (key: keyof Values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const result = validate(signUpSchema, values);
    if (result.errors) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const { needsConfirmation } = await signUp(result.data);
      if (needsConfirmation) {
        // email confirmation is turned on before public launch.
        setConfirmEmailFor(result.data.email);
        return;
      }
      toast('Welcome to Daynest. Your workspace is ready.');
      navigate(safeNextPath(next), { replace: true });
    } catch (err) {
      setFormError(authErrorMessage('signUp', err));
      // Keep inputs except the password (§8.3.1).
      setValues((v) => ({ ...v, password: '' }));
      setSubmitting(false);
    }
  }

  if (confirmEmailFor) {
    return (
      <AuthCard
        title="Check your email"
        footer={
          <Link to={signInTo} className={textLink}>
            Back to sign in
          </Link>
        }
      >
        <p className="text-text-2">
          We sent a confirmation link to{' '}
          <span className="font-medium text-text">{confirmEmailFor}</span>. Open it to finish
          creating your account.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Organize your day, and share it when you want to."
      footer={
        <>
          Already have an account?{' '}
          <Link to={signInTo} className={textLink}>
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormError message={formError} />
        <fieldset disabled={submitting} className="flex flex-col gap-4">
          <Input
            label="Your name"
            autoComplete="name"
            value={values.displayName}
            onChange={set('displayName')}
            error={errors.displayName}
            maxLength={50}
            autoFocus
          />
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            onChange={set('email')}
            error={errors.email}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            value={values.password}
            onChange={set('password')}
            error={errors.password}
            hint="At least 8 characters."
          />
        </fieldset>
        <Button type="submit" size="lg" loading={submitting} className="mt-2 w-full">
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
