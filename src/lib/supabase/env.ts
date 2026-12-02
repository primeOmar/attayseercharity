/** Supabase settings. Public URL + anon (publishable) key are safe in the browser. */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when the donor panel can run (otherwise pages explain it's being set up). */
export function supabaseConfigured() {
  return Boolean(supabaseUrl && supabaseAnonKey && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
