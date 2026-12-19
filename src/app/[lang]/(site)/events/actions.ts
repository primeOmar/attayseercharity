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
import { formLocale } from "@/i18n/form";
import { dictionaries } from "@/i18n/dictionaries";
import { localizeHref } from "@/i18n/config";

export interface RegisterState {
  ok?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "guests", string>>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function registerForEvent(_prev: RegisterState, form: FormData): Promise<RegisterState> {
  if (String(form.get("company") ?? "")) return { ok: true }; // honeypot
  const locale = formLocale(form);
  const t = dictionaries[locale].events.errors;
  const slug = String(form.get("event") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const phone = String(form.get("phone") ?? "").trim().slice(0, 30) || null;
  const guests = Math.round(Number(form.get("guests") ?? 1));

  const fieldErrors: RegisterState["fieldErrors"] = {};
  if (name.length < 2) fieldErrors.name = t.name;
  if (!EMAIL.test(email)) fieldErrors.email = t.email;
  if (!(guests >= 1 && guests <= 20)) fieldErrors.guests = t.guests;
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  if (!supabaseConfigured()) return { error: t.unavailable };
  if (!(await allow(`event:${await clientKey()}`, 8, 3600))) return { error: t.tooMany };

  const event = (await getEvents(locale)).find((e) => e.slug === slug);
  if (!event || !event.registrationEnabled || event.eventStatus === "cancelled") return { error: t.closed };
  if (Date.parse(event.endsAt ?? event.startsAt) < Date.now()) return { error: t.past };

  const db = createSupabaseAdmin();
  if (event.capacity) {
    const { data } = await db.from("event_registrations").select("guests").eq("event_id", event.id).eq("status", "registered");
    const taken = (data ?? []).reduce((n, r) => n + (r.guests as number), 0);
    if (taken + guests > event.capacity) {
      return { error: taken >= event.capacity ? t.full : t.left(event.capacity - taken) };
    }
  }

  const { error } = await db.from("event_registrations").insert({ event_id: event.id, full_name: name, email, phone, guests });
  if (error) {
    if (error.code === "23505") return { error: t.duplicate };
    console.error("[events] register failed:", error.message);
    return { error: t.failed };
  }

  after(async () => {
    if (!(await automationOn("eventRegistration"))) return;
    await sendEmail({
      ...opsEmails.eventRegistered({
        to: email,
        name,
        event: event.title,
        when: formatEventDate(event.startsAt, event.endsAt, locale),
        where: event.location,
        guests,
        url: absoluteUrl(localizeHref(`/events/${event.slug}`, locale)),
        locale,
      }),
      log: { category: "event", template: "event-registration" },
    });
  });
  return { ok: true };
}
