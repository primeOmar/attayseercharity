import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import { getLocale } from "@/i18n/server";
import { localizeHref } from "@/i18n/config";

export interface Donor {
  id: string;
  email: string;
  fullName: string | null;
  firstName: string | null;
  phone: string | null;
  country: string | null;
  notifyProjects: boolean;
  notifyReminders: boolean;
  onboarded: boolean;
  isAdmin: boolean;
}

/** Comma-separated list in ADMIN_EMAILS can publish projects. */
export function isAdminEmail(email: string) {
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

/**
 * The signed-in donor, or null. Reads the session cookie (request-time), so
 * callers must render behind <Suspense>. The data access layer: pages never
 * read the session themselves.
 */
export async function getDonor(): Promise<Donor | null> {
  if (!supabaseConfigured()) return null; // accounts not set up yet → treated as signed out
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;

  const { data: p } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  // Deactivated by staff (CRM): treated as signed out. Bootstrap admins are never locked out.
  if ((p as { status?: string } | null)?.status === "deactivated" && !isAdminEmail(user.email)) return null;

  const fullName = (p?.full_name as string | null) ?? null;
  return {
    id: user.id,
    email: user.email.toLowerCase(),
    fullName,
    firstName: fullName?.split(/\s+/)[0] ?? null,
    phone: (p?.phone as string | null) ?? null,
    country: (p?.country as string | null) ?? null,
    notifyProjects: Boolean(p?.notify_projects),
    notifyReminders: Boolean(p?.notify_reminders),
    onboarded: Boolean(p?.onboarded_at),
    isAdmin: isAdminEmail(user.email),
  };
}

/** As getDonor, but sends signed-out visitors to the sign-in page. */
export async function requireDonor(next = "/account"): Promise<Donor> {
  const donor = await getDonor();
  if (!donor) {
    const locale = await getLocale();
    redirect(localizeHref(`/login?next=${encodeURIComponent(localizeHref(next, locale))}`, locale));
  }
  return donor;
}
