import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readEnv } from './env';

// Phase 1: replace with the generated `Database` type:
//   npx supabase gen types typescript --local > src/lib/database.types.ts
let client: SupabaseClient | undefined;

/** Lazily-created browser client (publishable key only — never the service-role key). */
export function getSupabase(): SupabaseClient {
  if (!client) {
    const env = readEnv();
    client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}
