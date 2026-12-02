import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { readEnv } from './env';

export type DaynestClient = SupabaseClient<Database>;

let client: DaynestClient | undefined;

/** Lazily-created browser client (publishable key only — never the service-role key). */
export function getSupabase(): DaynestClient {
  if (!client) {
    const env = readEnv();
    client = createClient<Database>(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
      // tokens in localStorage, silent refresh, and pick up recovery links from the URL.
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}
