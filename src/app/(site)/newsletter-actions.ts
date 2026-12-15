"use server";

import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { allow, clientKey } from "@/lib/rate-limit";

export interface NewsletterState {
  ok?: boolean;
  error?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Footer / homepage sign-up: an explicit opt-in to occasional updates. */
export async function subscribeNewsletter(_prev: NewsletterState, form: FormData): Promise<NewsletterState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (String(form.get("company") ?? "")) return { ok: true }; // honeypot: bots fill hidden fields
  if (!EMAIL.test(email) || email.length > 254) return { error: "Please enter a valid email address." };
  if (!supabaseConfigured()) return { error: "Sign-up isn’t available yet. Please try again later." };
  if (!(await allow(`newsletter:${await clientKey()}`, 5, 3600))) return { error: "Too many attempts. Please try again later." };

  const { error } = await createSupabaseAdmin()
    .from("newsletter_subscribers")
    .upsert({ email, status: "subscribed", subscribed_at: new Date().toISOString(), unsubscribed_at: null }, { onConflict: "email" });
  if (error) {
    console.error("[newsletter] subscribe failed:", error.message);
    return { error: "We couldn’t sign you up right now. Please try again." };
  }
  return { ok: true };
}
