import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button, FormError, Input } from '@/components';
import { useAuth } from '@/app/providers/authContext';
import { authErrorMessage } from '@/lib/errors';
import { AuthCard, textLink } from './AuthCard';
import { safeNextPath } from './safeNextPath';
import { signInSchema, validate, type FieldErrors } from './schema';

type Values = { email: string; password: string };

/** Sign in. Returns to `?next=` after success. */
export function SignInPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [values, setValues] = useState<Values>({ email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const sessionEnded = params.get('reason') === 'ended';
  // Keeps `next` (e.g. a share link) when switching to sign-up.
  const next = params.get('next');
  const signUpTo = next ? `/signup?next=${encodeURIComponent(next)}` : '/signup';
  const set = (key: keyof Values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const result = validate(signInSchema, values);
    if (result.errors) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await signIn(result.data);
      navigate(safeNextPath(params.get('next')), { replace: true });
    } catch (err) {
      setFormError(authErrorMessage('signIn', err));
      setValues((v) => ({ ...v, password: '' }));
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle={
        sessionEnded
          ? 'Your session ended. Please sign in again.'
          : 'Sign in to pick up where you left off.'
      }
      footer={
        <>
          New to Daynest?{' '}
          <Link to={signUpTo} className={textLink}>
            Create an account
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormError message={formError} />
        <fieldset disabled={submitting} className="flex flex-col gap-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            onChange={set('email')}
            error={errors.email}
            autoFocus
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            value={values.password}
            onChange={set('password')}
            error={errors.password}
          />
        </fieldset>
        <div className="-mt-1 text-right text-sm">
          <Link to="/forgot-password" className={textLink}>
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
