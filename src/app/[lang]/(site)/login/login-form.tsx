"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { requestSignIn, verifySignInCode, type LoginState } from "./actions";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";
import { localizeHref } from "@/i18n/config";

const field =
  "h-13 w-full min-w-0 rounded-md border border-ink-950/15 bg-white px-4 text-base text-ink-950 placeholder:text-ink-500 focus:border-green-700 focus:outline-none";

export function LoginForm() {
  const q = useSearchParams();
  const locale = useLocale();
  const t = useT().login.form;
  const next = q.get("next") ?? localizeHref("/account", locale);
  const uid = useId();
  const [sendState, send, sending] = useActionState<LoginState, FormData>(requestSignIn, { step: "email" });
  const [codeState, verify, verifying] = useActionState<LoginState, FormData>(verifySignInCode, { step: "code" });
  const [restart, setRestart] = useState(0);

  // Which step are we on? (latest action result wins; "use a different email" resets)
  const onCode = sendState.step === "code" && restart === 0 && codeState.step !== "email";
  const email = sendState.email ?? "";
  const codeRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (onCode) codeRef.current?.focus();
  }, [onCode]);

  const linkError = q.get("error") === "link";
  const signedOut = q.get("signed-out") === "1";
  const deleted = q.get("deleted") === "1";
  const hidden = (
    <>
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="locale" value={locale} />
    </>
  );

  if (onCode) {
    return (
      <div>
        <div className="flex items-start gap-4 rounded-lg bg-wash-green p-5">
          <MailCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-green-700" />
          <p className="text-ink-700">
            {sendState.notice ?? t.checkEmail} {t.clickLink}
          </p>
        </div>

        <form action={verify} className="mt-8" noValidate>
          <input type="hidden" name="email" value={email} />
          {hidden}
          <label htmlFor={`${uid}-code`} className="mb-2 block text-sm text-ink-700">
            {t.code}
          </label>
          <input
            ref={codeRef}
            id={`${uid}-code`}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            dir="ltr"
            placeholder="123456"
            aria-invalid={Boolean(codeState.error)}
            aria-describedby={codeState.error ? `${uid}-code-error` : undefined}
            className={cn(field, "text-start font-mono text-2xl tracking-[0.4em]", codeState.error && "border-red-600")}
          />
          <div aria-live="polite">
            {(codeState.error || sendState.error) && (
              <p id={`${uid}-code-error`} className="mt-2 text-sm text-red-700">
                {codeState.error ?? sendState.error}
              </p>
            )}
          </div>
          <SubmitButton pending={verifying} label={t.signIn} pendingLabel={t.checking} />
        </form>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <form action={send}>
            <input type="hidden" name="email" value={email} />
            {hidden}
            <button type="submit" disabled={sending} className="font-medium text-green-700 underline-offset-4 hover:underline">
              {sending ? t.sending : t.sendNew}
            </button>
          </form>
          <button type="button" onClick={() => setRestart((n) => n + 1)} className="text-ink-500 underline-offset-4 hover:underline">
            {t.differentEmail}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      action={(fd) => {
        setRestart(0);
        return send(fd);
      }}
      noValidate
    >
      {linkError && (
        <p className="mb-6 rounded-md bg-wash-red px-4 py-3 text-sm text-red-700">
          {t.linkExpired}
        </p>
      )}
      {signedOut && <p className="mb-6 rounded-md bg-wash-green px-4 py-3 text-sm text-ink-700">{t.signedOut}</p>}
      {deleted && <p className="mb-6 rounded-md bg-wash-green px-4 py-3 text-sm text-ink-700">{t.deleted}</p>}
      {hidden}
      <label htmlFor={`${uid}-email`} className="mb-2 block text-sm text-ink-700">
        {t.email}
      </label>
      <input
        id={`${uid}-email`}
        name="email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        dir="ltr"
        defaultValue={email}
        placeholder="you@example.com"
        aria-invalid={Boolean(sendState.error)}
        aria-describedby={sendState.error ? `${uid}-email-error` : undefined}
        className={cn(field, "text-start", sendState.error && "border-red-600")}
      />
      <div aria-live="polite">
        {sendState.error && (
          <p id={`${uid}-email-error`} className="mt-2 text-sm text-red-700">
            {sendState.error}
          </p>
        )}
      </div>
      <SubmitButton pending={sending} label={t.continueEmail} pendingLabel={t.sendingLink} />
      <p className="mt-4 text-sm text-ink-500">{t.newHere}</p>
    </form>
  );
}

function SubmitButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="group mt-6 flex min-h-13 w-full items-center justify-center gap-3 rounded-pill bg-ink-950 px-5 py-3 text-[0.95rem] font-medium text-ivory-50 transition-[background-color,transform] hover:bg-green-700 active:scale-[0.99] disabled:opacity-70"
    >
      {pending ? (
        <>
          <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" />
          {pendingLabel}
        </>
      ) : (
        <>
          {label}
          <ArrowRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
        </>
      )}
    </button>
  );
}
