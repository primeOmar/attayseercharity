"use client";

import { useActionState, useId } from "react";
import { Check, Loader2 } from "lucide-react";
import { completeOnboarding, deleteAccount, savePreferences, saveProfile, type FormState } from "./actions";
import { cn } from "@/lib/utils";

const field =
  "h-12 w-full min-w-0 rounded-md border border-ink-950/15 bg-white px-4 text-base text-ink-950 placeholder:text-ink-500 focus:border-green-700 focus:outline-none";

function Status({ state }: { state: FormState }) {
  return (
    <span aria-live="polite" className="text-sm">
      {state.error && <span className="text-red-700">{state.error}</span>}
      {state.ok && (
        <span className="inline-flex items-center gap-1.5 text-green-700">
          <Check aria-hidden="true" className="size-4" /> Saved
        </span>
      )}
    </span>
  );
}

function Save({ pending, label = "Save changes", className }: { pending: boolean; label?: string; className?: string }) {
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
      {label}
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
        <span className="absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function OnboardingForm({ defaultName }: { defaultName?: string | null }) {
  const [state, action, pending] = useActionState(completeOnboarding, {});
  const id = useId();
  return (
    <form action={action} className="grid gap-6">
      <div>
        <label htmlFor={`${id}-name`} className="mb-2 block text-sm text-ink-700">
          Your name
        </label>
        <input id={`${id}-name`} name="full_name" autoComplete="name" maxLength={120} defaultValue={defaultName ?? ""} className={field} />
      </div>
      <fieldset className="min-w-0 divide-y divide-ink-950/10 border-y border-ink-950/10">
        <legend className="sr-only">Email preferences</legend>
        <Toggle name="notify_projects" label="New project alerts" hint="Be the first to hear when we launch a new project you can support." />
        <Toggle name="notify_reminders" label="Occasional giving reminders" hint="A gentle note now and then with what’s happening and where help is needed." />
      </fieldset>
      <p className="text-xs text-ink-500">You’ll always receive receipts and messages about your own gifts. You can change these choices any time.</p>
      <div className="flex flex-wrap items-center gap-4">
        <Save pending={pending} label="Finish setting up" />
        <Status state={state} />
      </div>
    </form>
  );
}

export function ProfileForm({ name, phone, country, email }: { name: string | null; phone: string | null; country: string | null; email: string }) {
  const [state, action, pending] = useActionState(saveProfile, {});
  const id = useId();
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-email`} className="mb-2 block text-sm text-ink-700">
          Email (sign-in)
        </label>
        <input id={`${id}-email`} value={email} readOnly className={cn(field, "bg-ink-950/[0.03] text-ink-500")} />
      </div>
      <div>
        <label htmlFor={`${id}-name`} className="mb-2 block text-sm text-ink-700">
          Full name
        </label>
        <input id={`${id}-name`} name="full_name" autoComplete="name" maxLength={120} defaultValue={name ?? ""} className={field} />
      </div>
      <div>
        <label htmlFor={`${id}-phone`} className="mb-2 block text-sm text-ink-700">
          Phone <span className="text-ink-500">(optional)</span>
        </label>
        <input id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" maxLength={30} defaultValue={phone ?? ""} className={field} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-country`} className="mb-2 block text-sm text-ink-700">
          Country <span className="text-ink-500">(optional)</span>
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
  return (
    <form action={action}>
      <fieldset className="min-w-0 divide-y divide-ink-950/10 border-y border-ink-950/10">
        <legend className="sr-only">Email preferences</legend>
        <Toggle name="notify_projects" label="New project alerts" hint="An email when we launch a new project, with a button to contribute." defaultChecked={projects} />
        <Toggle name="notify_reminders" label="Occasional giving reminders" hint="At most every few months, with what’s happening and where help is needed." defaultChecked={reminders} />
      </fieldset>
      <p className="mt-4 text-xs text-ink-500">Receipts, thank-yous and monthly-gift reminders about your own gifts are always sent.</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Save pending={pending} label="Save preferences" />
        <Status state={state} />
      </div>
    </form>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(deleteAccount, {});
  const id = useId();
  return (
    <form action={action} className="grid gap-4">
      <label htmlFor={`${id}-confirm`} className="text-sm text-ink-700">
        Type <strong className="font-medium text-ink-950">{email}</strong> to confirm
      </label>
      <input id={`${id}-confirm`} name="confirm" autoComplete="off" className={cn(field, "max-w-md")} />
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-red-600 px-6 py-2.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-600 hover:text-ivory-50 disabled:opacity-70"
        >
          {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          Delete my account
        </button>
        <Status state={state} />
      </div>
    </form>
  );
}
