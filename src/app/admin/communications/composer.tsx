"use client";

import { useState, useTransition } from "react";
import { Loader2, Send } from "lucide-react";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { inputClass } from "@/components/admin/field-editor";
import { buttonClass } from "@/components/admin/ui";
import { cn } from "@/lib/utils";
import { sendBulk, sendTest, type Compose, type SendResult } from "./actions";

export interface TemplateOption {
  id: string;
  title: string;
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  cta: { label: string; href: string } | null;
}

export function Composer({
  segments,
  templates,
  emailReady,
}: {
  segments: { key: string; label: string; description: string; count: number; marketing: boolean }[];
  templates: TemplateOption[];
  emailReady: boolean;
}) {
  const [c, setC] = useState<Compose>({ segment: "", subject: "", preheader: "", heading: "", bodyHtml: "", ctaLabel: "", ctaHref: "", template: null });
  const [editorKey, setEditorKey] = useState(0);
  const [result, setResult] = useState<SendResult | null>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState("");
  const seg = segments.find((s) => s.key === c.segment);
  const set = (p: Partial<Compose>) => setC((x) => ({ ...x, ...p }));

  const run = (label: string, fn: () => Promise<SendResult>) => {
    setBusy(label);
    start(async () => {
      try {
        setResult(await fn());
      } catch (e) {
        setResult({ ok: false, message: e instanceof Error ? e.message : "Failed." });
      } finally {
        setBusy("");
      }
    });
  };

  return (
    <div className="space-y-4">
      {!emailReady && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Email sending isn’t configured (SMTP_* or RESEND_API_KEY). Messages will be logged as skipped.</p>}
      {result && <p role="status" className={cn("rounded-lg px-3 py-2 text-sm", result.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800")}>{result.message}</p>}

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-stone-800">Send to</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {segments.map((s) => (
            <label key={s.key} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3 text-sm", c.segment === s.key ? "border-green-700 bg-green-50/60" : "border-stone-200 hover:bg-stone-50")}>
              <input type="radio" name="segment" value={s.key} checked={c.segment === s.key} onChange={() => set({ segment: s.key })} className="mt-0.5 accent-green-700" />
              <span>
                <span className="block font-medium text-stone-900">
                  {s.label} <span className="font-normal text-stone-500">· {s.count.toLocaleString()}</span>
                </span>
                <span className="block text-xs text-stone-500">{s.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {templates.length > 0 && (
        <label className="block text-sm font-medium text-stone-800">
          Start from a template
          <select
            value={c.template ?? ""}
            onChange={(e) => {
              const t = templates.find((x) => x.id === e.target.value);
              if (!t) return set({ template: null });
              set({ template: t.id, subject: t.subject, preheader: t.preheader, heading: t.heading, bodyHtml: t.body, ctaLabel: t.cta?.label ?? "", ctaHref: t.cta?.href ?? "" });
              setEditorKey((k) => k + 1);
            }}
            className={cn(inputClass, "mt-1.5 h-9 border-stone-300")}
          >
            <option value="">— None —</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </label>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-stone-800 sm:col-span-2">
          Subject
          <input value={c.subject} maxLength={150} onChange={(e) => set({ subject: e.target.value })} className={cn(inputClass, "mt-1.5 h-9 border-stone-300")} />
        </label>
        <label className="block text-sm font-medium text-stone-800">
          Heading
          <input value={c.heading} maxLength={150} onChange={(e) => set({ heading: e.target.value })} className={cn(inputClass, "mt-1.5 h-9 border-stone-300")} />
        </label>
        <label className="block text-sm font-medium text-stone-800">
          Preview text <span className="font-normal text-stone-500">(optional)</span>
          <input value={c.preheader} maxLength={150} onChange={(e) => set({ preheader: e.target.value })} className={cn(inputClass, "mt-1.5 h-9 border-stone-300")} />
        </label>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-stone-800">Message</p>
        <RichTextEditor key={editorKey} value={c.bodyHtml} onChange={(bodyHtml) => set({ bodyHtml })} />
        <p className="mt-1 text-xs text-stone-500">Type {"{{first_name}}"} to insert each person’s first name (or “friend”).</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-stone-800">
          Button text <span className="font-normal text-stone-500">(optional)</span>
          <input value={c.ctaLabel} maxLength={40} onChange={(e) => set({ ctaLabel: e.target.value })} className={cn(inputClass, "mt-1.5 h-9 border-stone-300")} />
        </label>
        <label className="block text-sm font-medium text-stone-800">
          Button link
          <input value={c.ctaHref} placeholder="/donate or https://…" onChange={(e) => set({ ctaHref: e.target.value })} className={cn(inputClass, "mt-1.5 h-9 border-stone-300")} />
        </label>
      </div>
      {seg?.marketing && <p className="text-xs text-stone-500">Each email includes a personal unsubscribe link, as required for marketing messages.</p>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 pt-4">
        <button type="button" disabled={pending} onClick={() => run("test", () => sendTest(JSON.stringify(c)))} className={buttonClass("secondary")}>
          {busy === "test" && <Loader2 aria-hidden="true" className="animate-spin" />} Send me a test
        </button>
        <button
          type="button"
          disabled={pending || !seg}
          onClick={() => seg && window.confirm(`Send “${c.subject || "(no subject)"}” to ${seg.count.toLocaleString()} recipient(s)? This can’t be undone.`) && run("send", () => sendBulk(JSON.stringify(c)))}
          className={buttonClass("brand")}
        >
          {busy === "send" ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Send aria-hidden="true" />} Send{seg ? ` to ${seg.count.toLocaleString()}` : ""}
        </button>
      </div>
    </div>
  );
}
