"use server";

import { after } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { allow, clientKey } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";
import { opsEmails } from "@/lib/donor-emails";
import { automationOn } from "@/lib/automations";

export interface VolunteerState {
  ok?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "consent", string>>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clip = (v: FormDataEntryValue | null, n: number) => String(v ?? "").trim().slice(0, n) || null;

export async function applyToVolunteer(_prev: VolunteerState, form: FormData): Promise<VolunteerState> {
  if (String(form.get("company") ?? "")) return { ok: true }; // honeypot
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const fieldErrors: VolunteerState["fieldErrors"] = {};
  if (name.length < 2) fieldErrors.name = "Please enter your name.";
  if (!EMAIL.test(email)) fieldErrors.email = "Please enter a valid email address.";
  if (form.get("consent") !== "on") fieldErrors.consent = "Please confirm we may contact you about volunteering.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  if (!supabaseConfigured()) return { error: "Applications aren’t available online yet. Please email us instead." };
  if (!(await allow(`volunteer:${await clientKey()}`, 4, 3600))) return { error: "Too many attempts. Please try again later." };

  const interests = form
    .getAll("interests")
    .map((v) => String(v).slice(0, 80))
    .slice(0, 10);
  const { error } = await createSupabaseAdmin()
    .from("volunteer_applications")
    .insert({
      full_name: name,
      email,
      phone: clip(form.get("phone"), 30),
      location: clip(form.get("location"), 120),
      interests,
      skills: clip(form.get("skills"), 1000),
      availability: clip(form.get("availability"), 200),
      experience: clip(form.get("experience"), 2000),
      message: clip(form.get("message"), 2000),
    });
  if (error) {
    console.error("[volunteer] insert failed:", error.message);
    return { error: "We couldn’t send your application right now. Please try again." };
  }

  after(async () => {
    if (await automationOn("volunteerReceived")) {
      await sendEmail({ ...opsEmails.volunteerReceived({ to: email, name }), log: { category: "volunteer", template: "volunteer-received" } });
    }
  });
  return { ok: true };
}
