"use client";

import { useActionState, useId } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { applyToVolunteer, type VolunteerState } from "./actions";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";

const field =
  "w-full min-w-0 rounded-md border border-ink-950/15 bg-white px-4 py-3 text-base text-ink-950 placeholder:text-ink-500 focus:border-green-700 focus:outline-none";

export function VolunteerForm({ interests }: { interests: { value: string; label: string }[] }) {
  const id = useId();
  const [state, action, pending] = useActionState<VolunteerState, FormData>(applyToVolunteer, {});
  const err = state.fieldErrors ?? {};
  const t = useT().volunteerPage.form;
  const locale = useLocale();

  if (state.ok) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-lg bg-green-700/10 p-6 text-green-800">
        <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <p>{t.sent}</p>
      </div>
    );
  }

  const label = (name: string, text: string, optional = false) => (
    <label htmlFor={`${id}-${name}`} className="mb-2 block text-sm text-ink-700">
      {text} {optional && <span className="text-ink-500">{t.optional}</span>}
    </label>
  );

  return (
    <form action={action} noValidate className="grid gap-5 rounded-photo bg-white p-6 sm:grid-cols-2 sm:p-8">
      <input type="hidden" name="locale" value={locale} />
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div>
        {label("name", t.fullName)}
        <input id={`${id}-name`} name="name" autoComplete="name" required className={cn(field, err.name && "border-red-600")} />
        {err.name && <p className="mt-1.5 text-sm text-red-700">{err.name}</p>}
      </div>
      <div>
        {label("email", t.email)}
        <input id={`${id}-email`} name="email" type="email" autoComplete="email" required className={cn(field, err.email && "border-red-600")} />
        {err.email && <p className="mt-1.5 text-sm text-red-700">{err.email}</p>}
      </div>
      <div>
        {label("phone", t.phone, true)}
        <input id={`${id}-phone`} name="phone" type="tel" dir="ltr" autoComplete="tel" className={cn(field, "text-start")} />
      </div>
      <div>
        {label("location", t.location, true)}
        <input id={`${id}-location`} name="location" placeholder={t.locationHint} className={field} />
      </div>
      <fieldset className="sm:col-span-2">
        <legend className="mb-3 text-sm text-ink-700">{t.interests}</legend>
        <div className="flex flex-wrap gap-2">
          {interests.map((i) => (
            <label key={i.value} className="inline-flex cursor-pointer items-center gap-2 rounded-pill border border-ink-950/15 px-4 py-2 text-sm has-[:checked]:border-green-700 has-[:checked]:bg-green-700/10">
              <input type="checkbox" name="interests" value={i.value} className="accent-green-700" />
              {i.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        {label("skills", t.skills, true)}
        <textarea id={`${id}-skills`} name="skills" rows={2} maxLength={1000} className={field} />
      </div>
      <div>
        {label("availability", t.availability, true)}
        <input id={`${id}-availability`} name="availability" placeholder={t.availabilityHint} maxLength={200} className={field} />
      </div>
      <div>
        {label("experience", t.experience, true)}
        <input id={`${id}-experience`} name="experience" maxLength={2000} className={field} />
      </div>
      <div className="sm:col-span-2">
        {label("message", t.message, true)}
        <textarea id={`${id}-message`} name="message" rows={3} maxLength={2000} className={field} />
      </div>
      <label className="flex items-start gap-3 text-sm text-ink-700 sm:col-span-2">
        <input type="checkbox" name="consent" className="mt-1 accent-green-700" />
        <span>
          {t.consent}
          {err.consent && <span className="mt-1 block text-red-700">{err.consent}</span>}
        </span>
      </label>
      {state.error && (
        <p role="alert" className="rounded-md bg-red-600/10 p-3 text-sm text-red-700 sm:col-span-2">
          {state.error}
        </p>
      )}
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-pill bg-ink-950 px-7 py-3.5 font-medium text-ivory-50 hover:bg-green-800 disabled:opacity-70"
        >
          {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {t.submit}
        </button>
      </div>
    </form>
  );
}
