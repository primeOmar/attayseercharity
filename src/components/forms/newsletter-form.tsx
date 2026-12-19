"use client";

import { useActionState, useId, useState, type FormEvent } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { subscribeNewsletter, type NewsletterState } from "@/app/[lang]/(site)/newsletter-actions";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Newsletter opt-in (stored in Supabase). Checked in the browser first, then on the server. */
export function NewsletterForm({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const id = useId();
  const t = useT();
  const locale = useLocale();
  const [state, action, pending] = useActionState<NewsletterState, FormData>(subscribeNewsletter, {});
  const [clientError, setClientError] = useState<string | null>(null);
  const error = clientError ?? state.error;
  const dark = tone === "dark";

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!EMAIL.test(email)) {
      e.preventDefault();
      setClientError(t.newsletter.invalidEmail);
      e.currentTarget.querySelector<HTMLInputElement>("input[type=email]")?.focus();
    }
  };

  if (state.ok) {
    return (
      <p role="status" className={cn("flex items-start gap-3 text-sm", dark ? "text-ivory-100" : "text-ink-800")}>
        <Check aria-hidden="true" className={cn("mt-0.5 size-4", dark ? "text-gold-400" : "text-green-700")} />
        <span>{t.newsletter.success}</span>
      </p>
    );
  }

  return (
    <form action={action} onSubmit={onSubmit} noValidate className="w-full">
      <label htmlFor={`${id}-email`} className="sr-only">
        {t.newsletter.emailLabel}
      </label>
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot for bots — hidden from people and assistive tech. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div
        className={cn(
          "flex items-center border-b transition-colors",
          dark ? "border-ivory-100/30 focus-within:border-gold-400" : "border-ink-950/25 focus-within:border-green-700",
        )}
      >
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={t.newsletter.placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={() => clientError && setClientError(null)}
          className={cn(
            "min-w-0 flex-1 bg-transparent py-4 text-base focus:outline-none",
            dark ? "text-ivory-50 placeholder:text-ivory-200/75" : "text-ink-950 placeholder:text-ink-500",
          )}
        />
        <button
          type="submit"
          disabled={pending}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-gold-metal text-ink-950 transition-transform hover:scale-105 disabled:opacity-70"
        >
          {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <ArrowRight aria-hidden="true" className="size-4" />}
          <span className="sr-only">{t.newsletter.subscribe}</span>
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className={cn("mt-2 text-sm", dark ? "text-red-500" : "text-red-700")}>
          {error}
        </p>
      )}
    </form>
  );
}
