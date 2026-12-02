"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDonor } from "@/lib/auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { donorSubscriptions, manageLink } from "@/lib/paystack";

export interface FormState {
  ok?: boolean;
  error?: string;
}

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max) || null;

/** First visit: name + explicit email opt-ins (nothing is pre-ticked). */
export async function completeOnboarding(_prev: FormState, form: FormData): Promise<FormState> {
  const donor = await getDonor();
  if (!donor) redirect("/login");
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
    .eq("id", donor.id);
  if (error) return { error: "We couldn’t save that. Please try again." };
  revalidatePath("/account", "layout");
  return { ok: true };
}

export async function saveProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const donor = await getDonor();
  if (!donor) redirect("/login");
  const phone = clean(form.get("phone"), 30);
  if (phone && !/^\+?[0-9\s()-]{7,20}$/.test(phone)) return { error: "Enter a valid phone number." };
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
    .eq("id", donor.id);
  if (error) return { error: "We couldn’t save your details. Please try again." };
  revalidatePath("/account", "layout");
  return { ok: true };
}

export async function savePreferences(_prev: FormState, form: FormData): Promise<FormState> {
  const donor = await getDonor();
  if (!donor) redirect("/login");
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("profiles")
    .update({
      notify_projects: form.get("notify_projects") === "on",
      notify_reminders: form.get("notify_reminders") === "on",
      updated_at: new Date().toISOString(),
    })
    .eq("id", donor.id);
  if (error) return { error: "We couldn’t save your preferences. Please try again." };
  revalidatePath("/account", "layout");
  return { ok: true };
}

/**
 * Opens Paystack's "manage subscription" page (update card / cancel). The link
 * is generated on demand because Paystack's links are short-lived — and only
 * for a subscription that belongs to the signed-in donor.
 */
export async function openManageLink(form: FormData) {
  const donor = await getDonor();
  if (!donor) redirect("/login");
  const code = String(form.get("code") ?? "");
  const owned = (await donorSubscriptions(donor.email)).some((s) => s.subscription_code === code);
  const link = owned ? await manageLink(code) : null;
  redirect(link ?? "/account/monthly?manage=unavailable");
}

/**
 * Deletes the donor account (profile + login). Paystack keeps its payment
 * records, which the foundation must retain for accounting.
 */
export async function deleteAccount(_prev: FormState, form: FormData): Promise<FormState> {
  const donor = await getDonor();
  if (!donor) redirect("/login");
  if (String(form.get("confirm") ?? "").trim().toLowerCase() !== donor.email) {
    return { error: "Type your email address exactly to confirm." };
  }
  const { error } = await createSupabaseAdmin().auth.admin.deleteUser(donor.id);
  if (error) return { error: "We couldn’t delete your account. Please contact us." };
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}
