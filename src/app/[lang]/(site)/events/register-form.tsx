"use client";

import { useActionState, useId } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { registerForEvent, type RegisterState } from "./actions";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";

const field =
  "w-full min-w-0 rounded-md border border-ink-950/15 bg-white px-4 py-3 text-base text-ink-950 placeholder:text-ink-500 focus:border-green-700 focus:outline-none";

export function RegisterForm({ slug }: { slug: string }) {
  const id = useId();
  const [state, action, pending] = useActionState<RegisterState, FormData>(registerForEvent, {});
  const err = state.fieldErrors ?? {};
  const t = useT().events.form;
  const locale = useLocale();

  if (state.ok) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-lg bg-green-700/10 p-5 text-green-800">
        <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <p>{t.registered}</p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5" noValidate>
      <input type="hidden" name="event" value={slug} />
      <input type="hidden" name="locale" value={locale} />
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div>
        <label htmlFor={`${id}-name`} className="mb-2 block text-sm text-ink-700">
          {t.fullName}
        </label>
        <input id={`${id}-name`} name="name" required autoComplete="name" className={cn(field, err.name && "border-red-600")} />
        {err.name && <p className="mt-1.5 text-sm text-red-700">{err.name}</p>}
      </div>
      <div>
        <label htmlFor={`${id}-email`} className="mb-2 block text-sm text-ink-700">
          {t.email}
        </label>
        <input id={`${id}-email`} name="email" type="email" required autoComplete="email" className={cn(field, err.email && "border-red-600")} />
        {err.email && <p className="mt-1.5 text-sm text-red-700">{err.email}</p>}
      </div>
      <div className="grid grid-cols-[1fr_7rem] gap-4">
        <div className="min-w-0">
          <label htmlFor={`${id}-phone`} className="mb-2 block text-sm text-ink-700">
            {t.phone} <span className="text-ink-500">{t.optional}</span>
          </label>
          <input id={`${id}-phone`} name="phone" type="tel" dir="ltr" autoComplete="tel" className={cn(field, "text-start")} />
        </div>
        <div>
          <label htmlFor={`${id}-guests`} className="mb-2 block text-sm text-ink-700">
            {t.people}
          </label>
          <input id={`${id}-guests`} name="guests" type="number" min={1} max={20} defaultValue={1} className={cn(field, err.guests && "border-red-600")} />
        </div>
      </div>
      {err.guests && <p className="-mt-3 text-sm text-red-700">{err.guests}</p>}
      {state.error && (
        <p role="alert" className="rounded-md bg-red-600/10 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 rounded-pill bg-ink-950 px-6 py-3.5 font-medium text-ivory-50 hover:bg-green-800 disabled:opacity-70"
      >
        {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
        {t.submit}
      </button>
      <p className="text-xs text-ink-500">{t.privacy}</p>
    </form>
  );
}
