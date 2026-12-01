import { z } from 'zod';

const schema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(1),
  VITE_TURNSTILE_SITE_KEY: z.string().min(1),
  VITE_APP_URL: z.url(),
});

export type Env = z.infer<typeof schema>;

/** Validates public env vars. Throws a readable error if .env.local is missing values. */
export function readEnv(source: Record<string, unknown> = import.meta.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Missing or invalid env vars: ${keys}. Copy .env.example to .env.local.`);
  }
  return parsed.data;
}
