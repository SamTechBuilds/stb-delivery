import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * The same STB Core project, auth system and staff account as STB App.
 * Only the publishable/anon key is used here. The service-role key never appears in this app.
 *
 * detectSessionInUrl is off: public links keep their token in the URL fragment (/#<token>),
 * and Supabase must never read that fragment as a sign-in.
 */
export const supabase: SupabaseClient = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: "stb-delivery-auth",
  },
});

/** Read at render time, so a build without config shows a clear message instead of failing silently. */
export function supabaseConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}
