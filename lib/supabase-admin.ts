import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const globalForSupabase = globalThis as unknown as { serviceSupabase: SupabaseClient | undefined };

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable: ${name}`);
  return v;
}

/** Серверный клиент с service role: обходит RLS, только для API / auth / seed. */
export function getServiceSupabase(): SupabaseClient {
  if (globalForSupabase.serviceSupabase) {
    return globalForSupabase.serviceSupabase;
  }
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  globalForSupabase.serviceSupabase = client;
  return client;
}
