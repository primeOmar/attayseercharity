"use client";

import { useActionState, useId } from "react";
import { Check, Loader2 } from "lucide-react";
import { completeOnboarding, deleteAccount, savePreferences, saveProfile, type FormState } from "./actions";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";

/** Lets the server action answer in the page language. */
function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

const field =
  "h-12 w-full min-w-0 rounded-md border border-ink-950/15 bg-white px-4 text-base text-ink-950 placeholder:text-ink-500 focus:border-green-700 focus:outline-none";

function Status({ state }: { state: FormState }) {
  const t = useT().account.forms;
  return (
    <span aria-live="polite" className="text-sm">
      {state.error && <span className="text-red-700">{state.error}</span>}
      {state.ok && (
        <span className="inline-flex items-center gap-1.5 text-green-700">
          <Check aria-hidden="true" className="size-4" /> {t.saved}
        </span>
      )}
    </span>
  );
}

function Save({ pending, label, className }: { pending: boolean; label?: string; className?: string }) {
  const t = useT().account.forms;
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-pill bg-ink-950 px-6 py-2.5 text-sm font-medium text-ivory-50 transition-colors hover:bg-green-700 disabled:opacity-70",
        className,
      )}
    >
      {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
      {label ?? t.save}
    </button>
  );
}

function Toggle({ name, label, hint, defaultChecked }: { name: string; label: string; hint: string; defaultChecked?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-6 py-4">
      <span className="min-w-0">
        <span className="block font-medium text-ink-950">{label}</span>
        <span className="mt-0.5 block text-sm text-ink-500">{hint}</span>
      </span>
      <span className="relative mt-1 inline-flex shrink-0">
        <input id={id} name={name} type="checkbox" defaultChecked={defaultChecked} className="peer sr-only" />
        <span className="h-6 w-11 rounded-full bg-ink-950/20 transition-colors peer-checked:bg-green-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-green-700" />
        <span className="absolute start-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5" />
      </span>
    </label>
  );
}

export function OnboardingForm({ defaultName }: { defaultName?: string | null }) {
  const [state, action, pending] = useActionState(completeOnboarding, {});
  const id = useId();
  const t = useT().account.forms;
  return (
    <form action={action} className="grid gap-6">
      <LocaleField />
      <div>
        <label htmlFor={`${id}-name`} className="mb-2 block text-sm text-ink-700">
          {t.yourName}
        </label>
        <input id={`${id}-name`} name="full_name" autoComplete="name" maxLength={120} defaultValue={defaultName ?? ""} className={field} />
      </div>
      <fieldset className="min-w-0 divide-y divide-ink-950/10 border-y border-ink-950/10">
        <legend className="sr-only">{t.emailPrefs}</legend>
        <Toggle name="notify_projects" label={t.projects} hint={t.projectsHint} />
        <Toggle name="notify_reminders" label={t.reminders} hint={t.remindersHint} />
      </fieldset>
      <p className="text-xs text-ink-500">{t.onboardingNote}</p>
      <div className="flex flex-wrap items-center gap-4">
        <Save pending={pending} label={t.finish} />
        <Status state={state} />
      </div>
    </form>
  );
}

export function ProfileForm({ name, phone, country, email }: { name: string | null; phone: string | null; country: string | null; email: string }) {
  const [state, action, pending] = useActionState(saveProfile, {});
  const id = useId();
  const t = useT().account.forms;
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      <LocaleField />
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-email`} className="mb-2 block text-sm text-ink-700">
          {t.emailSignIn}
        </label>
        <input id={`${id}-email`} value={email} readOnly dir="ltr" className={cn(field, "bg-ink-950/[0.03] text-start text-ink-500")} />
      </div>
      <div>
        <label htmlFor={`${id}-name`} className="mb-2 block text-sm text-ink-700">
          {t.fullName}
        </label>
        <input id={`${id}-name`} name="full_name" autoComplete="name" maxLength={120} defaultValue={name ?? ""} className={field} />
      </div>
      <div>
        <label htmlFor={`${id}-phone`} className="mb-2 block text-sm text-ink-700">
          {t.phone} <span className="text-ink-500">{t.optional}</span>
        </label>
        <input id={`${id}-phone`} name="phone" type="tel" dir="ltr" autoComplete="tel" maxLength={30} defaultValue={phone ?? ""} className={cn(field, "text-start")} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-country`} className="mb-2 block text-sm text-ink-700">
          {t.country} <span className="text-ink-500">{t.optional}</span>
        </label>
        <input id={`${id}-country`} name="country" autoComplete="country-name" maxLength={60} defaultValue={country ?? ""} className={field} />
      </div>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <Save pending={pending} />
        <Status state={state} />
      </div>
    </form>
  );
}

export function PreferencesForm({ projects, reminders }: { projects: boolean; reminders: boolean }) {
  const [state, action, pending] = useActionState(savePreferences, {});
  const t = useT().account.forms;
  return (
    <form action={action}>
      <LocaleField />
      <fieldset className="min-w-0 divide-y divide-ink-950/10 border-y border-ink-950/10">
        <legend className="sr-only">{t.emailPrefs}</legend>
        <Toggle name="notify_projects" label={t.projects} hint={t.projectsHintProfile} defaultChecked={projects} />
        <Toggle name="notify_reminders" label={t.reminders} hint={t.remindersHintProfile} defaultChecked={reminders} />
      </fieldset>
      <p className="mt-4 text-xs text-ink-500">{t.alwaysSent}</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Save pending={pending} label={t.savePrefs} />
        <Status state={state} />
      </div>
    </form>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(deleteAccount, {});
  const id = useId();
  const t = useT().account.forms;
  return (
    <form action={action} className="grid gap-4">
      <LocaleField />
      <label htmlFor={`${id}-confirm`} className="text-sm text-ink-700">
        {t.typeToConfirm[0]} <strong dir="ltr" className="font-medium text-ink-950">{email}</strong> {t.typeToConfirm[1]}
      </label>
      <input id={`${id}-confirm`} name="confirm" dir="ltr" autoComplete="off" className={cn(field, "max-w-md text-start")} />
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-red-600 px-6 py-2.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-600 hover:text-ivory-50 disabled:opacity-70"
        >
          {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {t.deleteButton}
        </button>
        <Status state={state} />
      </div>
    </form>
  );
}
