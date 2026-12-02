"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { requestSignIn, verifySignInCode, type LoginState } from "./actions";
import { cn } from "@/lib/utils";

const field =
  "h-13 w-full min-w-0 rounded-md border border-ink-950/15 bg-white px-4 text-base text-ink-950 placeholder:text-ink-500 focus:border-green-700 focus:outline-none";

export function LoginForm() {
  const q = useSearchParams();
  const next = q.get("next") ?? "/account";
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

  if (onCode) {
    return (
      <div>
        <div className="flex items-start gap-4 rounded-lg bg-wash-green p-5">
          <MailCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-green-700" />
          <p className="text-ink-700">
            {sendState.notice ?? "Check your email."} Click the link in it, or enter the 6-digit code below.
          </p>
        </div>

        <form action={verify} className="mt-8" noValidate>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <label htmlFor={`${uid}-code`} className="mb-2 block text-sm text-ink-700">
            6-digit code
          </label>
          <input
            ref={codeRef}
            id={`${uid}-code`}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            placeholder="123456"
            aria-invalid={Boolean(codeState.error)}
            aria-describedby={codeState.error ? `${uid}-code-error` : undefined}
            className={cn(field, "font-mono text-2xl tracking-[0.4em]", codeState.error && "border-red-600")}
          />
          <div aria-live="polite">
            {(codeState.error || sendState.error) && (
              <p id={`${uid}-code-error`} className="mt-2 text-sm text-red-700">
                {codeState.error ?? sendState.error}
              </p>
            )}
          </div>
          <SubmitButton pending={verifying} label="Sign in" pendingLabel="Checking…" />
        </form>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <form action={send}>
            <input type="hidden" name="email" value={email} />
            <input type="hidden" name="next" value={next} />
            <button type="submit" disabled={sending} className="font-medium text-green-700 underline-offset-4 hover:underline">
              {sending ? "Sending…" : "Send a new code"}
            </button>
          </form>
          <button type="button" onClick={() => setRestart((n) => n + 1)} className="text-ink-500 underline-offset-4 hover:underline">
            Use a different email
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
          That sign-in link has expired or was already used. Enter your email for a new one.
        </p>
      )}
      {signedOut && <p className="mb-6 rounded-md bg-wash-green px-4 py-3 text-sm text-ink-700">You’ve been signed out.</p>}
      <input type="hidden" name="next" value={next} />
      <label htmlFor={`${uid}-email`} className="mb-2 block text-sm text-ink-700">
        Email address
      </label>
      <input
        id={`${uid}-email`}
        name="email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        defaultValue={email}
        placeholder="you@example.com"
        aria-invalid={Boolean(sendState.error)}
        aria-describedby={sendState.error ? `${uid}-email-error` : undefined}
        className={cn(field, sendState.error && "border-red-600")}
      />
      <div aria-live="polite">
        {sendState.error && (
          <p id={`${uid}-email-error`} className="mt-2 text-sm text-red-700">
            {sendState.error}
          </p>
        )}
      </div>
      <SubmitButton pending={sending} label="Continue with email" pendingLabel="Sending your link…" />
      <p className="mt-4 text-sm text-ink-500">
        New here? The same step creates your account — no password needed. We’ll email you a secure link and code.
      </p>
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
