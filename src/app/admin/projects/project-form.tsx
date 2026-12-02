"use client";

import { useActionState, useId, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { saveProject, type ProjectFormState } from "./actions";
import type { ProjectRow } from "@/lib/campaigns";
import { cn } from "@/lib/utils";

const field =
  "w-full min-w-0 rounded-md border border-ink-950/15 bg-white px-4 py-3 text-base text-ink-950 placeholder:text-ink-500 focus:border-green-700 focus:outline-none";

function Label({ htmlFor, children, hint }: { htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm text-ink-700">
      {children} {hint && <span className="text-ink-500">{hint}</span>}
    </label>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1.5 text-sm text-red-700">{message}</p> : null;
}

export function ProjectForm({
  project,
  causes,
  imageKeys,
}: {
  project?: ProjectRow;
  causes: { slug: string; title: string }[];
  imageKeys: string[];
}) {
  const [state, action, pending] = useActionState<ProjectFormState, FormData>(saveProject, {});
  const id = useId();
  const [title, setTitle] = useState(project?.title ?? "");
  const err = state.fieldErrors ?? {};
  const suggestedSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  return (
    <form action={action} className="grid gap-6 rounded-lg border border-ink-950/10 bg-white p-6 sm:grid-cols-2 sm:p-8">
      {project && <input type="hidden" name="id" value={project.id} />}
      <div className="sm:col-span-2">
        <Label htmlFor={`${id}-title`}>Title</Label>
        <input
          id={`${id}-title`}
          name="title"
          required
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={cn(field, err.title && "border-red-600")}
        />
        <FieldError message={err.title} />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={`${id}-slug`} hint="(web address — leave empty to use the title)">
          Slug
        </Label>
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-sm text-ink-500">/campaigns/</span>
          <input
            id={`${id}-slug`}
            name="slug"
            defaultValue={project?.slug ?? ""}
            placeholder={suggestedSlug || "my-project"}
            className={cn(field, err.slug && "border-red-600")}
          />
        </div>
        <FieldError message={err.slug} />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={`${id}-summary`} hint="(shown on cards and in the announcement email)">
          Summary
        </Label>
        <textarea
          id={`${id}-summary`}
          name="summary"
          required
          maxLength={400}
          rows={3}
          defaultValue={project?.summary ?? ""}
          className={cn(field, err.summary && "border-red-600")}
        />
        <FieldError message={err.summary} />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={`${id}-body`} hint="(optional — blank lines start new paragraphs)">
          Details
        </Label>
        <textarea id={`${id}-body`} name="body" maxLength={8000} rows={7} defaultValue={project?.body ?? ""} className={field} />
      </div>
      <div>
        <Label htmlFor={`${id}-cause`}>Programme</Label>
        <select id={`${id}-cause`} name="cause_slug" defaultValue={project?.cause_slug ?? causes[0]?.slug} className={field}>
          {causes.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor={`${id}-image`}>Photo</Label>
        <select id={`${id}-image`} name="image_key" defaultValue={project?.image_key ?? "ctaChildren"} className={field}>
          {imageKeys.map((k) => (
            <option key={k} value={k}>
              {k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor={`${id}-when`} hint="(e.g. “March 2027”)">
          When
        </Label>
        <input id={`${id}-when`} name="when_label" maxLength={60} defaultValue={project?.when_label ?? ""} className={field} />
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <div className="min-w-0">
          <Label htmlFor={`${id}-goal`} hint="(optional)">
            Funding goal
          </Label>
          <input id={`${id}-goal`} name="goal" inputMode="decimal" defaultValue={project?.goal ?? ""} className={cn(field, err.goal && "border-red-600")} />
          <FieldError message={err.goal} />
        </div>
        <div>
          <Label htmlFor={`${id}-currency`}>Currency</Label>
          <select id={`${id}-currency`} name="currency" defaultValue={project?.currency ?? "KES"} className={field}>
            <option value="KES">KES</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </div>
      <div>
        <Label htmlFor={`${id}-raised`} hint="(optional — shows a progress bar)">
          Raised so far
        </Label>
        <input id={`${id}-raised`} name="raised" inputMode="decimal" defaultValue={project?.raised ?? ""} className={field} />
      </div>
      <label className="flex items-center gap-3 self-end pb-3 text-ink-700">
        <input type="checkbox" name="featured" defaultChecked={project?.featured} className="size-5 accent-green-700" />
        Feature on the homepage
      </label>
      <div aria-live="polite" className="sm:col-span-2">
        {state.error && <p className="rounded-md bg-wash-red px-4 py-3 text-sm text-red-700">{state.error}</p>}
      </div>
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-12 items-center gap-2 rounded-pill bg-ink-950 px-7 py-3 text-sm font-medium text-ivory-50 hover:bg-green-700 disabled:opacity-70"
        >
          {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {project ? "Save changes" : "Create draft"}
        </button>
      </div>
    </form>
  );
}
