"use server";

import { after } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { allow, clientKey } from "@/lib/rate-limit";
import { getEvents } from "@/lib/content/public";
import { sendEmail } from "@/lib/email";
import { opsEmails } from "@/lib/donor-emails";
import { automationOn } from "@/lib/automations";
import { absoluteUrl } from "@/lib/seo";
import { formatEventDate } from "@/lib/dates";

export interface RegisterState {
  ok?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "guests", string>>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function registerForEvent(_prev: RegisterState, form: FormData): Promise<RegisterState> {
  if (String(form.get("company") ?? "")) return { ok: true }; // honeypot
  const slug = String(form.get("event") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const phone = String(form.get("phone") ?? "").trim().slice(0, 30) || null;
  const guests = Math.round(Number(form.get("guests") ?? 1));

  const fieldErrors: RegisterState["fieldErrors"] = {};
  if (name.length < 2) fieldErrors.name = "Please enter your name.";
  if (!EMAIL.test(email)) fieldErrors.email = "Please enter a valid email address.";
  if (!(guests >= 1 && guests <= 20)) fieldErrors.guests = "Between 1 and 20 people.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  if (!supabaseConfigured()) return { error: "Registration isn’t available yet. Please contact us instead." };
  if (!(await allow(`event:${await clientKey()}`, 8, 3600))) return { error: "Too many attempts. Please try again later." };

  const event = (await getEvents()).find((e) => e.slug === slug);
  if (!event || !event.registrationEnabled || event.eventStatus === "cancelled") return { error: "Registration for this event is closed." };
  if (Date.parse(event.endsAt ?? event.startsAt) < Date.now()) return { error: "This event has already taken place." };

  const db = createSupabaseAdmin();
  if (event.capacity) {
    const { data } = await db.from("event_registrations").select("guests").eq("event_id", event.id).eq("status", "registered");
    const taken = (data ?? []).reduce((n, r) => n + (r.guests as number), 0);
    if (taken + guests > event.capacity) {
      return { error: taken >= event.capacity ? "Sorry — this event is full." : `Only ${event.capacity - taken} place(s) left.` };
    }
  }

  const { error } = await db.from("event_registrations").insert({ event_id: event.id, full_name: name, email, phone, guests });
  if (error) {
    if (error.code === "23505") return { error: "This email address is already registered for this event." };
    console.error("[events] register failed:", error.message);
    return { error: "We couldn’t register you right now. Please try again." };
  }

  after(async () => {
    if (!(await automationOn("eventRegistration"))) return;
    await sendEmail({
      ...opsEmails.eventRegistered({
        to: email,
        name,
        event: event.title,
        when: formatEventDate(event.startsAt, event.endsAt),
        where: event.location,
        guests,
        url: absoluteUrl(`/events/${event.slug}`),
      }),
      log: { category: "event", template: "event-registration" },
    });
  });
  return { ok: true };
}
