"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, X, XCircle } from "lucide-react";
import { buttonClass, type ButtonVariant } from "./ui";
import { cn } from "@/lib/utils";

/** Submit button that shows a spinner while its form's action runs. */
export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
  name,
  value,
  formAction,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  className?: string;
  name?: string;
  value?: string;
  formAction?: (fd: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} formAction={formAction} disabled={pending} className={cn(buttonClass(variant, size), className)}>
      {pending && <Loader2 aria-hidden="true" className="animate-spin" />}
      {children}
    </button>
  );
}

/**
 * Button that opens a confirmation dialog, then submits a server action with
 * the given hidden fields. Used for every destructive or important action.
 */
export function ConfirmAction({
  action,
  fields,
  label,
  title,
  body,
  confirmLabel = "Confirm",
  variant = "danger-outline",
  confirmVariant = "danger",
  size = "md",
  requireText,
  children,
}: {
  action: (fd: FormData) => void | Promise<void>;
  fields?: Record<string, string>;
  label: ReactNode;
  title: string;
  body?: ReactNode;
  confirmLabel?: string;
  variant?: ButtonVariant;
  confirmVariant?: ButtonVariant;
  size?: "sm" | "md";
  /** Ask the user to type this text to confirm (e.g. for deletions). */
  requireText?: string;
  /** Extra inputs inside the dialog (e.g. a reason). */
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [typed, setTyped] = useState("");
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={buttonClass(variant, size)}>
        {label}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={`${id}-t`}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 p-0 shadow-2xl backdrop:bg-stone-950/50"
        onClose={() => setTyped("")}
      >
        <form action={action} className="p-5 sm:p-6">
          {fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <h2 id={`${id}-t`} className="text-lg font-semibold text-stone-900">
            {title}
          </h2>
          {body && <div className="mt-2 text-sm text-stone-600">{body}</div>}
          {children && <div className="mt-4 space-y-3">{children}</div>}
          {requireText && (
            <label className="mt-4 block text-sm text-stone-700">
              Type <strong className="font-semibold">{requireText}</strong> to confirm
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-lg border border-stone-300 px-3 text-sm focus:border-stone-500 focus:outline-none"
                autoComplete="off"
              />
            </label>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className={buttonClass("secondary")}>
              Cancel
            </button>
            <DialogSubmit variant={confirmVariant} disabled={Boolean(requireText) && typed.trim() !== requireText} onDone={() => ref.current?.close()}>
              {confirmLabel}
            </DialogSubmit>
          </div>
        </form>
      </dialog>
    </>
  );
}

function DialogSubmit({ children, variant, disabled, onDone }: { children: ReactNode; variant: ButtonVariant; disabled?: boolean; onDone: () => void }) {
  const { pending } = useFormStatus();
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !pending) onDone();
    was.current = pending;
  }, [pending, onDone]);
  return (
    <button type="submit" disabled={disabled || pending} className={buttonClass(variant)}>
      {pending && <Loader2 aria-hidden="true" className="animate-spin" />}
      {children}
    </button>
  );
}

/**
 * Success / error toast driven by ?ok= / ?error= in the URL (set by server
 * actions on redirect). Removes the parameter so a refresh doesn't repeat it.
 */
export function FlashToast() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const ok = params.get("ok");
  const error = params.get("error");
  const [shown, setShown] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  // Pick up a new message during render (the URL param is removed right after).
  const incoming = ok || error ? `${error ? "error" : "ok"}:${error ?? ok}` : null;
  const [seen, setSeen] = useState<string | null>(null);
  if (incoming && incoming !== seen) {
    setSeen(incoming);
    setShown({ tone: error ? "error" : "ok", text: (error ?? ok)! });
  } else if (!incoming && seen) {
    setSeen(null); // so the same message (e.g. “Saved.”) shows again next time
  }

  useEffect(() => {
    if (!ok && !error) return;
    const next = new URLSearchParams(params);
    next.delete("ok");
    next.delete("error");
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  }, [ok, error, params, pathname, router]);

  // Auto-hide, independent of the URL clean-up above.
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), shown.tone === "error" ? 9000 : 4500);
    return () => clearTimeout(t);
  }, [shown]);

  if (!shown) return null;
  return (
    <div
      role={shown.tone === "error" ? "alert" : "status"}
      className={cn(
        "fixed right-4 bottom-4 z-[70] flex max-w-[min(26rem,calc(100vw-2rem))] items-start gap-3 rounded-xl border bg-white px-4 py-3 text-sm shadow-xl",
        shown.tone === "error" ? "border-red-600/30" : "border-green-700/25",
      )}
    >
      {shown.tone === "error" ? <XCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-red-600" /> : <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-green-700" />}
      <p className="min-w-0 flex-1 text-stone-800">{shown.text}</p>
      <button type="button" onClick={() => setShown(null)} className="text-stone-400 hover:text-stone-700" aria-label="Dismiss">
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

/** GET filter bar: submits on change so tables update without a button. */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      method="get"
      role="search"
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t.tagName === "SELECT" || (t as HTMLInputElement).type === "date" || (t as HTMLInputElement).type === "checkbox") ref.current?.requestSubmit();
      }}
      className={cn("flex flex-wrap items-end gap-2", className)}
    >
      {children}
      <button type="submit" className="sr-only">
        Apply filters
      </button>
    </form>
  );
}

