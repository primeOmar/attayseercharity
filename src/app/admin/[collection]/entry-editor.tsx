"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, Loader2, Save } from "lucide-react";
import { FieldEditor, fromLocalInput, inputClass } from "@/components/admin/field-editor";
import { buttonClass } from "@/components/admin/ui";
import type { Doc, Field } from "@/lib/content/fields";
import { cn, slugify } from "@/lib/utils";
import { saveEntry, type EntryResult } from "./actions";

export interface EntryDraft {
  title: string;
  slug: string;
  status: "draft" | "published" | "scheduled" | "archived";
  publish_at: string | null;
  featured: boolean;
  data: Doc;
  seo: Doc;
}

function toLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function EntryEditor({
  collection,
  id,
  initial,
  fields,
  seoFields,
  singular,
  featuredLabel,
  publicPrefix,
  canPublish,
}: {
  collection: string;
  id: string | null;
  initial: EntryDraft;
  fields: Field[];
  seoFields: Field[] | null;
  singular: string;
  featuredLabel?: string;
  /** e.g. "/news/" — shown before the slug; null when items have no page. */
  publicPrefix: string | null;
  canPublish: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState<EntryDraft>(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<EntryResult | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"content" | "seo">("content");

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (patch: Partial<EntryDraft>) => {
    setV((x) => ({ ...x, ...patch }));
    setDirty(true);
  };

  function save(status: EntryDraft["status"], previewAfter = false) {
    const payload = { ...v, status };
    start(async () => {
      const r = await saveEntry(collection, id, JSON.stringify(payload));
      setResult(r);
      setErrors(r.errors ?? {});
      if (!r.ok) return;
      setDirty(false);
      setV(payload);
      if (previewAfter && publicPrefix !== null) {
        window.open(`/api/preview?enable=1&to=${encodeURIComponent(`${publicPrefix}${slugify(v.slug || v.title)}`)}`, "_blank", "noopener");
      }
      if (!id && r.id) router.replace(`/admin/${collection}/edit?id=${r.id}`);
      else router.refresh();
    });
  }

  const tabs = seoFields ? (["content", "seo"] as const) : (["content"] as const);

  return (
    <div className="grid gap-6 pb-10 lg:grid-cols-[1fr_18rem]">
      <div className="min-w-0 space-y-5">
        {result && (
          <p role="status" className={cn("rounded-lg px-3.5 py-2.5 text-sm", result.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800")}>
            {result.message}
          </p>
        )}
        <div className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
          <label className="block text-sm font-medium text-stone-800">
            Title <span className="text-red-600">*</span>
            <input
              value={v.title}
              maxLength={200}
              onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value).slice(0, 80) }) })}
              className={cn(inputClass, "mt-1.5 h-11 text-base", errors.title ? "border-red-500" : "border-stone-300")}
            />
            {errors.title && <span className="mt-1 block text-xs text-red-700">{errors.title}</span>}
          </label>
          <label className="mt-4 block text-sm font-medium text-stone-800">
            Web address
            <span className={cn("mt-1.5 flex items-center overflow-hidden rounded-lg border bg-white focus-within:border-stone-500", errors.slug ? "border-red-500" : "border-stone-300")}>
              {publicPrefix !== null && <span className="shrink-0 border-r border-stone-200 bg-stone-50 px-2.5 py-2 text-sm text-stone-500">{publicPrefix}</span>}
              <input
                value={v.slug}
                maxLength={80}
                onChange={(e) => {
                  setSlugTouched(true);
                  set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") });
                }}
                onBlur={() => set({ slug: slugify(v.slug) })}
                className="h-9 min-w-0 flex-1 px-2.5 text-sm focus:outline-none"
              />
            </span>
            {errors.slug ? <span className="mt-1 block text-xs text-red-700">{errors.slug}</span> : id && <span className="mt-1 block text-xs text-stone-500">Changing the address breaks links people have already shared.</span>}
          </label>
        </div>

        {tabs.length > 1 && (
          <div role="tablist" className="flex gap-1 border-b border-stone-200">
            {tabs.map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", tab === t ? "border-stone-900 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800")}
              >
                {t === "content" ? "Content" : "SEO & sharing"}
                {t === "seo" && Object.keys(errors).some((k) => k.startsWith("seo.")) && <span className="ml-1 text-red-600">•</span>}
              </button>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
          {tab === "content" ? (
            <FieldEditor fields={fields} value={v.data} onChange={(data) => set({ data })} errors={errors} />
          ) : (
            <>
              <p className="mb-4 text-sm text-stone-600">Optional. When empty, the title, summary and main photo are used for search results and social sharing.</p>
              <FieldEditor fields={seoFields!} value={v.seo} onChange={(seo) => set({ seo })} errors={errors} path="seo." />
            </>
          )}
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-stone-900">Publishing</h2>
          <p className="mt-1 text-xs text-stone-500">
            Currently: <strong className="font-medium text-stone-700">{initial.status}</strong>
            {dirty && " · unsaved changes"}
          </p>
          {featuredLabel && (
            <label className="mt-3 flex items-center gap-2 text-sm text-stone-800">
              <input type="checkbox" checked={v.featured} onChange={(e) => set({ featured: e.target.checked })} className="size-4 accent-green-700" />
              {featuredLabel}
            </label>
          )}
          <div className="mt-4 grid gap-2">
            {canPublish && (
              <button type="button" disabled={pending} onClick={() => save("published")} className={buttonClass("brand")}>
                {pending && <Loader2 aria-hidden="true" className="animate-spin" />}
                {initial.status === "published" ? "Update live version" : "Publish"}
              </button>
            )}
            {initial.status === "published" ? (
              <button type="button" disabled={pending} onClick={() => save("draft")} className={buttonClass("secondary")}>
                Unpublish & save as draft
              </button>
            ) : (
              <button type="button" disabled={pending} onClick={() => save("draft")} className={buttonClass("secondary")}>
                <Save aria-hidden="true" /> Save draft
              </button>
            )}
            {publicPrefix !== null && initial.status !== "published" && (
              <button type="button" disabled={pending} onClick={() => save("draft", true)} className={buttonClass("ghost")}>
                <Eye aria-hidden="true" /> Save draft & preview
              </button>
            )}
          </div>
          {canPublish && (
            <details className="mt-4 border-t border-stone-100 pt-3">
              <summary className="cursor-pointer text-sm font-medium text-stone-700">Schedule for later</summary>
              <label className="mt-2 block text-xs text-stone-600">
                Publish at (your local time)
                <input
                  type="datetime-local"
                  value={toLocal(v.publish_at)}
                  onChange={(e) => set({ publish_at: fromLocalInput(e.target.value) })}
                  className={cn(inputClass, "mt-1 h-9", errors.publish_at ? "border-red-500" : "border-stone-300")}
                />
              </label>
              {errors.publish_at && <span className="mt-1 block text-xs text-red-700">{errors.publish_at}</span>}
              <button type="button" disabled={pending || !v.publish_at} onClick={() => save("scheduled")} className={cn(buttonClass("secondary", "sm"), "mt-2 w-full")}>
                Schedule
              </button>
            </details>
          )}
          {!canPublish && <p className="mt-3 text-xs text-stone-500">An editor with publishing rights will review and publish this {singular.toLowerCase()}.</p>}
        </div>
      </aside>
    </div>
  );
}
