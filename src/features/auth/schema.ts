import { z } from 'zod';

/** validation rules, shared by the forms and their tests. */

const email = z.email('Enter a valid email address.');

export const signUpSchema = z.object({
  displayName: z.string().trim().min(1, 'Enter your name.').max(50, 'Use 50 characters or fewer.'),
  email,
  password: z.string().min(8, 'Use at least 8 characters.'),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  password: z.string().min(8, 'Use at least 8 characters.'),
});

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

/** Validates `values`; returns parsed data or the first message per field. */
export function validate<S extends z.ZodType<Record<string, unknown>>>(
  schema: S,
  values: unknown,
): { data: z.infer<S>; errors: null } | { data: null; errors: FieldErrors<z.infer<S>> } {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, errors: null };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return { data: null, errors: errors as FieldErrors<z.infer<S>> };
}
