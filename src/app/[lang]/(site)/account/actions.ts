"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDonor } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { donorSubscriptions, manageLink } from "@/lib/paystack";
import { formDictionary, formLocale } from "@/i18n/form";
import { localizeHref } from "@/i18n/config";

/** Signed-out visitors go to the login page in the language they were using. */
const toLogin = (form: FormData) => redirect(localizeHref("/login", formLocale(form)));

export interface FormState {
  ok?: boolean;
  error?: string;
}

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max) || null;

/** First visit: name + explicit email opt-ins (nothing is pre-ticked). */
export async function completeOnboarding(_prev: FormState, form: FormData): Promise<FormState> {
  const donor = await getDonor();
  if (!donor) toLogin(form);
  const t = formDictionary(form).account.errors;
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: clean(form.get("full_name"), 120),
      notify_projects: form.get("notify_projects") === "on",
      notify_reminders: form.get("notify_reminders") === "on",
      onboarded_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", donor!.id);
  if (error) return { error: t.save };
  revalidatePath("/[lang]/account", "layout");
  return { ok: true };
}

export async function saveProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const donor = await getDonor();
  if (!donor) toLogin(form);
  const t = formDictionary(form).account.errors;
  const phone = clean(form.get("phone"), 30);
  if (phone && !/^\+?[0-9\s()-]{7,20}$/.test(phone)) return { error: t.phone };
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: clean(form.get("full_name"), 120),
      phone,
      country: clean(form.get("country"), 60),
      onboarded_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", donor!.id);
  if (error) return { error: t.saveDetails };
  revalidatePath("/[lang]/account", "layout");
  return { ok: true };
}

export async function savePreferences(_prev: FormState, form: FormData): Promise<FormState> {
  const donor = await getDonor();
  if (!donor) toLogin(form);
  const t = formDictionary(form).account.errors;
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("profiles")
    .update({
      notify_projects: form.get("notify_projects") === "on",
      notify_reminders: form.get("notify_reminders") === "on",
      updated_at: new Date().toISOString(),
    })
    .eq("id", donor!.id);
  if (error) return { error: t.savePrefs };
  revalidatePath("/[lang]/account", "layout");
  return { ok: true };
}

/**
 * Opens Paystack's "manage subscription" page (update card / cancel). The link
 * is generated on demand because Paystack's links are short-lived — and only
 * for a subscription that belongs to the signed-in donor.
 */
export async function openManageLink(form: FormData) {
  const donor = await getDonor();
  if (!donor) return toLogin(form);
  const code = String(form.get("code") ?? "");
  const owned = (await donorSubscriptions(donor.email)).some((s) => s.subscription_code === code);
  const link = owned ? await manageLink(code) : null;
  redirect(link ?? localizeHref("/account/monthly?manage=unavailable", formLocale(form)));
}

/**
 * Deletes the donor account (profile + login). Paystack keeps its payment
 * records, which the foundation must retain for accounting.
 */
export async function deleteAccount(_prev: FormState, form: FormData): Promise<FormState> {
  const donor = await getDonor();
  if (!donor) return toLogin(form);
  const t = formDictionary(form).account.errors;
  if (String(form.get("confirm") ?? "").trim().toLowerCase() !== donor.email) {
    return { error: t.confirm };
  }
  const { error } = await createSupabaseAdmin().auth.admin.deleteUser(donor.id);
  if (error) return { error: t.delete };
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect(localizeHref("/login?deleted=1", formLocale(form)));
}
