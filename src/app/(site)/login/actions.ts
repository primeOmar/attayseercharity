"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import { sendEmail, emailConfigured } from "@/lib/email";
import { accountEmails } from "@/lib/donor-emails";
import { redactEmails } from "@/lib/redact";

export interface LoginState {
  step: "email" | "code";
  email?: string;
  error?: string;
  notice?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Only allow same-site relative paths after sign-in. */
async function safeNext(raw: unknown) {
  const s = typeof raw === "string" ? raw : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/account";
}

async function origin() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host"))?.split(",")[0].trim() ?? "localhost:3000";
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return `${local ? "http" : "https"}://${host}`;
}

/** Step 1 — email in, sign-in email out. */
export async function requestSignIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = await safeNext(form.get("next"));
  if (!EMAIL.test(email) || email.length > 254) return { step: "email", error: "Enter a valid email address." };
  if (!supabaseConfigured()) return { step: "email", email, error: "Donor accounts are being set up. Please check back soon." };

  const admin = createSupabaseAdmin();
  // Accounts deactivated by staff can’t sign in (the column exists once migration 0002 has run).
  const { data: existing } = await admin.from("profiles").select("*").eq("email", email).maybeSingle();
  if ((existing as { status?: string } | null)?.status === "deactivated") {
    return { step: "email", email, error: "This account has been deactivated. Please contact us if you think this is a mistake." };
  }

  // Throttle: 1 per minute, 5 per hour per address.
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { data: recent } = await admin
    .from("auth_email_log")
    .select("sent_at")
    .eq("email", email)
    .gte("sent_at", hourAgo)
    .order("sent_at", { ascending: false });
  if (recent && recent.length >= 5) {
    return { step: "code", email, error: "Too many sign-in emails. Please wait a while, or use the latest code we sent." };
  }
  if (recent?.[0] && Date.now() - +new Date(recent[0].sent_at as string) < 60_000) {
    return { step: "code", email, notice: "We just sent you an email — check your inbox (and spam folder)." };
  }

  // Creates the account on first use (magic-link sign-up).
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties) {
    console.error("[login] generateLink failed:", redactEmails(error?.message ?? "no properties"));
    return { step: "email", email, error: "We couldn’t send a sign-in email right now. Please try again." };
  }
  const { hashed_token, email_otp, verification_type } = data.properties;
  const isNew = verification_type === "signup" || !data.user?.last_sign_in_at;
  const link = `${await origin()}/auth/confirm?token_hash=${encodeURIComponent(hashed_token)}&type=${verification_type}&next=${encodeURIComponent(next)}`;

  if (!emailConfigured()) {
    // Local development without email set up: print the link so you can still sign in.
    if (process.env.NODE_ENV !== "production") console.info(`[login] dev sign-in link: ${link}  code: ${email_otp}`);
    else {
      // Names only — never values.
      const missing = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"].filter((k) => !process.env[k]?.trim());
      console.error(`[login] email not configured — missing on this deployment: ${missing.join(", ")} (or set RESEND_API_KEY)`);
      return { step: "email", email, error: "Sign-in emails are not configured yet." };
    }
  } else {
    const sent = await sendEmail(accountEmails.signIn({ to: email, link, code: email_otp, isNew }));
    if (!sent) return { step: "email", email, error: "We couldn’t send a sign-in email right now. Please try again." };
  }

  // Count towards the throttle only once an email has actually gone out, so a
  // failed send never shows "we just sent you an email".
  const { error: logError } = await admin.from("auth_email_log").insert({ email });
  if (logError) console.error("[login] throttle log failed:", logError.message);

  return { step: "code", email, notice: `We sent a sign-in link and code to ${email}.` };
}

/** Step 2 (alternative to the link) — the 6-digit code from the email. */
export async function verifySignInCode(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const token = String(form.get("code") ?? "").replace(/\D/g, "");
  const next = await safeNext(form.get("next"));
  if (!EMAIL.test(email)) return { step: "email", error: "Start again with your email address." };
  if (token.length < 6) return { step: "code", email, error: "Enter the 6-digit code from the email." };

  const supabase = await createSupabaseServer();
  // The code's type depends on whether the account is new; try both.
  let ok = false;
  for (const type of ["email", "signup", "magiclink"] as EmailOtpType[]) {
    const { error } = await supabase.auth.verifyOtp({ email, token, type });
    if (!error) {
      ok = true;
      break;
    }
  }
  if (!ok) return { step: "code", email, error: "That code is incorrect or has expired. Request a new one." };
  redirect(next);
}

export async function signOut() {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect("/login?signed-out=1");
}
