import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { z } from 'zod';
import { Button, FormError, Input } from '@/components';
import { AuthCard, textLink } from '@/features/auth/AuthCard';

/** join_workspace on the server: 1–30 characters after trimming. */
const guestNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name.')
  .max(30, 'Use 30 characters or fewer.');

/** invited to {workspace}": the name step of /join/:token. */
export function GuestNameForm({
  workspaceName,
  initialName = '',
  submitting = false,
  error = null,
  signInTo,
  onSubmit,
}: {
  workspaceName: string;
  /** A returning guest's previous name. */
  initialName?: string;
  submitting?: boolean;
  /** A form-level error, e.g. "Please try again." */
  error?: string | null;
  /** Sign-in link for people with an account (comes back to this link afterwards). */
  signInTo: string;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState<string>();

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = guestNameSchema.safeParse(name);
    if (!result.success) {
      setNameError(result.error.issues[0]?.message);
      return;
    }
    setNameError(undefined);
    onSubmit(result.data);
  }

  return (
    <AuthCard
      title={`You're invited to ${workspaceName}`}
      subtitle="Enter a name so others know who made each change. No account needed."
      footer={
        <>
          Have an account?{' '}
          <Link to={signInTo} className={textLink}>
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <FormError message={error} />
        <fieldset disabled={submitting} className="flex flex-col gap-4">
          <Input
            label="Display name"
            autoComplete="nickname"
            maxLength={30}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={nameError}
            autoFocus
          />
          <Button type="submit" size="lg" loading={submitting}>
            Join
          </Button>
        </fieldset>
      </form>
    </AuthCard>
  );
}
