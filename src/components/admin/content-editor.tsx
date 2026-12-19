"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Eye, Loader2, RotateCcw, Save, Send } from "lucide-react";
import { cancelSchedule, discardDraft, saveContent, type SaveResult } from "@/app/admin/website/actions";
import type { Doc, Field } from "@/lib/content/fields";
import { cn } from "@/lib/utils";
import { FieldEditor, fromLocalInput } from "./field-editor";
import { buttonClass } from "./ui";

export interface ContentStatus {
  live: boolean;
  unpublished: boolean;
  scheduledAt: string | null;
  publishedAt: string | null;
  publishedBy: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

const fmt = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "";

/**
 * Editor for one site_content document with the draft → preview → publish
 * workflow. Pass `fields` for a schema form, or `children` (render prop) for a
 * custom editor such as the homepage section manager.
 */
export function ContentEditor({
  contentKey,
  initial,
  fields,
  status,
  canPublish,
  critical,
  previewPath,
  reference,
  children,
}: {
  contentKey: string;
  /** Translation mode: the English document, shown beside each field. */
  reference?: Doc;
  initial: Doc;
  fields?: Field[];
  status: ContentStatus;
  canPublish: boolean;
  critical?: boolean;
  previewPath?: string;
  children?: (props: { value: Doc; onChange: (v: Doc) => void; errors: Record<string, string> }) => ReactNode;
}) {
  const router = useRouter();
  const [value, setValue] = useState<Doc>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SaveResult | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string>("");
  const scheduleRef = useRef<HTMLDialogElement>(null);
  const [when, setWhen] = useState("");

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const onChange = (v: Doc) => {
    setValue(v);
    setDirty(true);
  };

  function run(label: string, fn: () => Promise<SaveResult>, after?: (r: SaveResult) => void) {
    setBusy(label);
    start(async () => {
      try {
        const r = await fn();
        setResult(r);
        if (r.errors) setErrors(r.errors);
        if (r.ok) {
          setDirty(false);
          router.refresh();
        }
        after?.(r);
      } catch (e) {
        setResult({ ok: false, message: e instanceof Error ? e.message : "Something went wrong." });
      } finally {
        setBusy("");
      }
    });
  }

  const save = (intent: "draft" | "publish" | "schedule", at?: string | null) => saveContent(contentKey, JSON.stringify(value), intent, at);

  const preview = () =>
    run("preview", () => save("draft"), (r) => {
      if (r.ok && previewPath) window.open(`/api/preview?enable=1&to=${encodeURIComponent(previewPath)}`, "_blank", "noopener");
    });

  const publish = () => {
    if (critical && !window.confirm("This changes every page of the website. Publish now?")) return;
    run("publish", () => save("publish"));
  };

  const errorCount = Object.keys(errors).length;

  return (
    <div className="pb-24">
      <StatusLine status={status} dirty={dirty} />
      {result && (
        <p role="status" className={cn("mb-4 rounded-lg px-3.5 py-2.5 text-sm", result.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800")}>
          {result.message}
          {errorCount > 0 && !result.ok && ` (${errorCount} field${errorCount === 1 ? "" : "s"})`}
        </p>
      )}

      {children ? children({ value, onChange, errors }) : fields ? (
        <div className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
          <FieldEditor fields={fields} value={value} onChange={onChange} errors={errors} reference={reference} />
        </div>
      ) : null}

      {/* Sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur lg:left-[var(--admin-sidebar,16rem)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <span className="mr-auto text-xs text-stone-500">{dirty ? "Unsaved changes" : status.unpublished ? "Draft differs from the live site" : "Up to date"}</span>
          {status.unpublished && !dirty && (
            <button
              type="button"
              disabled={pending}
              onClick={() => window.confirm("Discard the draft and go back to the live version?") && run("discard", () => discardDraft(contentKey), (r) => r.ok && window.location.reload())}
              className={buttonClass("ghost", "sm")}
            >
              <RotateCcw aria-hidden="true" /> Discard draft
            </button>
          )}
          {previewPath && (
            <button type="button" disabled={pending} onClick={preview} className={buttonClass("secondary", "sm")}>
              {busy === "preview" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Eye aria-hidden="true" />} Preview
            </button>
          )}
          <button type="button" disabled={pending} onClick={() => run("draft", () => save("draft"))} className={buttonClass("secondary", "sm")}>
            {busy === "draft" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Save aria-hidden="true" />} Save draft
          </button>
          {canPublish && (
            <>
              <button type="button" disabled={pending} onClick={() => scheduleRef.current?.showModal()} className={buttonClass("secondary", "sm")}>
                <CalendarClock aria-hidden="true" /> Schedule
              </button>
              <button type="button" disabled={pending} onClick={publish} className={buttonClass("brand", "sm")}>
                {busy === "publish" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Send aria-hidden="true" />} Publish
              </button>
            </>
          )}
        </div>
      </div>

      <dialog ref={scheduleRef} aria-label="Schedule publishing" className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 p-0 shadow-2xl backdrop:bg-stone-950/50">
        <form
          method="dialog"
          className="p-5"
          onSubmit={(e) => {
            e.preventDefault();
            scheduleRef.current?.close();
            run("schedule", () => save("schedule", fromLocalInput(when)));
          }}
        >
          <h2 className="text-lg font-semibold text-stone-900">Schedule publishing</h2>
          <p className="mt-1 text-sm text-stone-600">The current editor content is saved as a draft and goes live automatically at this time.</p>
          <label className="mt-4 block text-sm font-medium text-stone-800">
            Publish at (your local time)
            <input type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} className="mt-1.5 h-9 w-full rounded-lg border border-stone-300 px-3 text-sm" />
          </label>
          {status.scheduledAt && (
            <button
              type="button"
              onClick={() => {
                scheduleRef.current?.close();
                run("unschedule", () => cancelSchedule(contentKey));
              }}
              className="mt-3 text-sm text-red-700 underline"
            >
              Cancel the existing schedule ({fmt(status.scheduledAt)})
            </button>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => scheduleRef.current?.close()} className={buttonClass("secondary")}>
              Cancel
            </button>
            <button type="submit" className={buttonClass("brand")}>
              Schedule
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

function StatusLine({ status, dirty }: { status: ContentStatus; dirty: boolean }) {
  const parts: ReactNode[] = [];
  if (!status.live) parts.push(<span key="d">Showing the original website content (never published from the dashboard)</span>);
  else parts.push(<span key="p">Live since {fmt(status.publishedAt)}{status.publishedBy ? ` by ${status.publishedBy}` : ""}</span>);
  if (status.scheduledAt) parts.push(<span key="s" className="font-medium text-amber-800">Scheduled for {fmt(status.scheduledAt)}</span>);
  if (status.updatedAt && status.unpublished) parts.push(<span key="u">Draft saved {fmt(status.updatedAt)}{status.updatedBy ? ` by ${status.updatedBy}` : ""}</span>);
  if (dirty) parts.push(<span key="x" className="font-medium text-stone-800">Unsaved changes</span>);
  return <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">{parts}</p>;
}
