"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { FieldEditor, inputClass } from "@/components/admin/field-editor";
import { buttonClass } from "@/components/admin/ui";
import { CAMPAIGN_FIELDS, CAMPAIGN_STATUS_INFO } from "@/lib/content/campaign-fields";
import type { Doc, Field } from "@/lib/content/fields";
import { cn, slugify } from "@/lib/utils";
import { saveCampaign, type CampaignResult } from "./actions";

export interface CampaignDraft {
  title: string;
  slug: string;
  status: keyof typeof CAMPAIGN_STATUS_INFO;
  featured: boolean;
  data: Doc;
  seo: Doc;
}

export function CampaignEditor({ id, initial, seoFields }: { id: string | null; initial: CampaignDraft; seoFields: Field[] }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<CampaignResult | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"content" | "seo">("content");

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (patch: Partial<CampaignDraft>) => {
    setV((x) => ({ ...x, ...patch }));
    setDirty(true);
  };
  const save = () =>
    start(async () => {
      const r = await saveCampaign(id, JSON.stringify(v));
      setResult(r);
      setErrors(r.errors ?? {});
      if (!r.ok) return;
      setDirty(false);
      if (!id && r.id) router.replace(`/admin/campaigns/edit?id=${r.id}`);
      else router.refresh();
    });

  return (
    <div className="min-w-0 space-y-5">
      {result && <p role="status" className={cn("rounded-lg px-3.5 py-2.5 text-sm", result.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800")}>{result.message}</p>}
      <div className="grid gap-4 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-2 sm:p-6">
        <label className="block text-sm font-medium text-stone-800 sm:col-span-2">
          Campaign name <span className="text-red-600">*</span>
          <input
            value={v.title}
            maxLength={120}
            onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value).slice(0, 60) }) })}
            className={cn(inputClass, "mt-1.5 h-11 text-base", errors.title ? "border-red-500" : "border-stone-300")}
          />
          {errors.title && <span className="mt-1 block text-xs text-red-700">{errors.title}</span>}
        </label>
        <label className="block text-sm font-medium text-stone-800">
          Web address
          <span className={cn("mt-1.5 flex items-center overflow-hidden rounded-lg border bg-white", errors.slug ? "border-red-500" : "border-stone-300")}>
            <span className="shrink-0 border-r border-stone-200 bg-stone-50 px-2.5 py-2 text-sm text-stone-500">/campaigns/</span>
            <input
              value={v.slug}
              maxLength={60}
              onChange={(e) => {
                setSlugTouched(true);
                set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") });
              }}
              onBlur={() => set({ slug: slugify(v.slug) })}
              className="h-9 min-w-0 flex-1 px-2.5 text-sm focus:outline-none"
            />
          </span>
          {errors.slug ? (
            <span className="mt-1 block text-xs text-red-700">{errors.slug}</span>
          ) : (
            id && <span className="mt-1 block text-xs text-stone-500">Donations are linked to this address — avoid changing it once live.</span>
          )}
        </label>
        <label className="block text-sm font-medium text-stone-800">
          Status
          <select value={v.status} onChange={(e) => set({ status: e.target.value as CampaignDraft["status"] })} className={cn(inputClass, "mt-1.5 h-9 border-stone-300")}>
            {Object.entries(CAMPAIGN_STATUS_INFO).map(([k, label]) => (
              <option key={k} value={k}>
                {k[0].toUpperCase() + k.slice(1)} — {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-stone-800 sm:col-span-2">
          <input type="checkbox" checked={v.featured} onChange={(e) => set({ featured: e.target.checked })} className="size-4 accent-green-700" />
          Feature on the homepage
        </label>
      </div>

      <div role="tablist" className="flex gap-1 border-b border-stone-200">
        {(["content", "seo"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", tab === t ? "border-stone-900 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800")}
          >
            {t === "content" ? "Details" : "SEO & sharing"}
          </button>
        ))}
      </div>
      <div className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
        {tab === "content" ? (
          <FieldEditor fields={CAMPAIGN_FIELDS} value={v.data} onChange={(data) => set({ data })} errors={errors} />
        ) : (
          <FieldEditor fields={seoFields} value={v.seo} onChange={(seo) => set({ seo })} errors={errors} path="seo." />
        )}
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <span className="mr-auto text-xs text-stone-500">{dirty ? "Unsaved changes" : "Saved"}</span>
        <button type="button" disabled={pending} onClick={save} className={buttonClass("brand")}>
          {pending && <Loader2 aria-hidden="true" className="animate-spin" />} {id ? "Save changes" : "Create campaign"}
        </button>
      </div>
    </div>
  );
}
