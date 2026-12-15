/** Supabase settings. Public URL + anon (publishable) key are safe in the browser. */
export const supabaseUrl = projectOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");

/**
 * Keep only https://<ref>.supabase.co. A pasted ".../rest/v1/" (the Data API
 * page shows that form) makes every call fail with "Invalid path specified".
 */
function projectOrigin(raw: string) {
  const value = raw.trim().replace(/^["']|["']$/g, "");
  if (!value) return "";
  try {
    return new URL(value).origin;
  } catch {
    return value;
  }
}
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when the donor panel can run (otherwise pages explain it's being set up). */
export function supabaseConfigured() {
  return Boolean(supabaseUrl && supabaseAnonKey && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
