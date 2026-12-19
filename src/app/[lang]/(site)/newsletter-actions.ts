"use server";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { allow, clientKey } from "@/lib/rate-limit";
import { formDictionary } from "@/i18n/form";

export interface NewsletterState {
  ok?: boolean;
  error?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Footer / homepage sign-up: an explicit opt-in to occasional updates. */
export async function subscribeNewsletter(_prev: NewsletterState, form: FormData): Promise<NewsletterState> {
  const t = formDictionary(form).newsletter;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (String(form.get("company") ?? "")) return { ok: true }; // honeypot: bots fill hidden fields
  if (!EMAIL.test(email) || email.length > 254) return { error: t.invalidEmail };
  if (!supabaseConfigured()) return { error: t.unavailable };
  if (!(await allow(`newsletter:${await clientKey()}`, 5, 3600))) return { error: t.tooMany };

  const { error } = await createSupabaseAdmin()
    .from("newsletter_subscribers")
    .upsert({ email, status: "subscribed", subscribed_at: new Date().toISOString(), unsubscribed_at: null }, { onConflict: "email" });
  if (error) {
    console.error("[newsletter] subscribe failed:", error.message);
    return { error: t.failed };
  }
  return { ok: true };
}
