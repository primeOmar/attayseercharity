"use client";

import { useId, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Copy, ImageIcon, Plus, Trash2, X } from "lucide-react";
import { emptyDoc, type Doc, type Field, type LinkValue, type MediaValue } from "@/lib/content/fields";
import { cn } from "@/lib/utils";
import { MediaPicker, type MediaKind } from "./media-picker";
import { RichTextEditor } from "./rich-text-editor";
import { buttonClass } from "./ui";

export const inputClass =
  "w-full rounded-lg border bg-white px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200 disabled:bg-stone-50";

/** ISO → value for <input type="datetime-local"> in the editor's own timezone. */
function toLocalInput(iso: unknown) {
  if (typeof iso !== "string" || !iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

/**
 * Schema-driven form. Controlled: the parent owns the document and errors
 * (keys like "title" or "steps.0.title", as returned by validateDoc).
 *
 * Translation mode (`reference` = the English document): each field shows the
 * English text it translates, inputs are right-to-left, and lists keep the
 * English items (no adding, removing or reordering — items match by position).
 */
export function FieldEditor({
  fields,
  value,
  onChange,
  errors = {},
  path = "",
  columns = 2,
  reference,
}: {
  fields: Field[];
  value: Doc;
  onChange: (next: Doc) => void;
  errors?: Record<string, string>;
  path?: string;
  columns?: 1 | 2;
  reference?: Doc;
}) {
  return (
    <div className={cn("grid gap-x-5 gap-y-4", columns === 2 && !reference && "sm:grid-cols-2")}>
      {fields.map((f) => (
        <div key={f.name} className={cn((f.wide || ["list", "gallery", "richtext"].includes(f.type)) && "sm:col-span-2")}>
          <FieldInput
            field={f}
            value={value[f.name]}
            onChange={(v) => onChange({ ...value, [f.name]: v })}
            errors={errors}
            path={path}
            reference={reference ? (reference[f.name] ?? null) : undefined}
          />
        </div>
      ))}
    </div>
  );
}

/** The English text a translated field stands for. */
function referenceText(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string").join(" · ");
  if (typeof v === "object" && "label" in v) return String((v as { label?: unknown }).label ?? "");
  return "";
}

function FieldShell({
  field,
  id,
  error,
  children,
  as = "label",
  reference,
}: {
  field: Field;
  id: string;
  error?: string;
  children: ReactNode;
  as?: "label" | "fieldset";
  reference?: unknown;
}) {
  const ref = reference === undefined || field.type === "list" ? null : referenceText(reference);
  const head = (
    <span className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-medium text-stone-800">
      <span>
        {field.label}
        {field.required && <span className="text-red-600"> *</span>}
      </span>
    </span>
  );
  const english =
    ref === null ? null : (
      <span lang="en" dir="ltr" className="mb-1.5 block rounded-md bg-stone-50 px-2.5 py-1.5 text-xs leading-relaxed text-stone-600">
        <span className="font-medium text-stone-500">English: </span>
        {ref || <em className="text-stone-400">(empty)</em>}
      </span>
    );
  const tail = (
    <>
      {field.hint && <span className="mt-1 block text-xs text-stone-500">{field.hint}</span>}
      {error && (
        <span id={`${id}-err`} role="alert" className="mt-1 block text-xs font-medium text-red-700">
          {error}
        </span>
      )}
    </>
  );
  if (as === "fieldset")
    return (
      <fieldset aria-describedby={error ? `${id}-err` : undefined}>
        <legend className="contents">{head}</legend>
        {english}
        {children}
        {tail}
      </fieldset>
    );
  return (
    <div>
      <label htmlFor={id} className="block">
        {head}
      </label>
      {english}
      {children}
      {tail}
    </div>
  );
}

function FieldInput({
  field: f,
  value,
  onChange,
  errors,
  path,
  reference,
}: {
  field: Field;
  value: unknown;
  onChange: (v: unknown) => void;
  errors: Record<string, string>;
  path: string;
  /** English value (translation mode only). */
  reference?: unknown;
}) {
  const id = useId();
  const key = path + f.name;
  const error = errors[key];
  const translating = reference !== undefined;
  const aria = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-err` : undefined,
    ...(translating ? { dir: "rtl", lang: "ar" } : {}),
  } as const;
  const border = error ? "border-red-500" : "border-stone-300";
  const str = typeof value === "string" ? value : value == null ? "" : String(value);

  switch (f.type) {
    case "text":
    case "email":
    case "url":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <input
            {...aria}
            type={f.type === "url" ? "text" : f.type}
            inputMode={f.type === "url" ? "url" : undefined}
            value={str}
            maxLength={f.max}
            placeholder={f.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={cn(inputClass, border, "h-9")}
          />
          {f.max && str.length > f.max * 0.8 && <Counter n={str.length} max={f.max} />}
        </FieldShell>
      );
    case "textarea":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <textarea
            {...aria}
            value={str}
            maxLength={f.max}
            rows={f.rows ?? 3}
            onChange={(e) => onChange(e.target.value)}
            className={cn(inputClass, border, "py-2 leading-relaxed")}
          />
          {f.max && <Counter n={str.length} max={f.max} />}
        </FieldShell>
      );
    case "richtext":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <div dir={translating ? "rtl" : undefined} lang={translating ? "ar" : undefined}>
            <RichTextEditor id={id} value={str} onChange={onChange} invalid={Boolean(error)} />
          </div>
        </FieldShell>
      );
    case "number":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <input
            {...aria}
            type="number"
            value={value == null ? "" : String(value)}
            min={f.min}
            max={f.max}
            step={f.step ?? "any"}
            onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
            className={cn(inputClass, border, "h-9")}
          />
        </FieldShell>
      );
    case "date":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <input {...aria} type="date" value={str.slice(0, 10)} onChange={(e) => onChange(e.target.value || null)} className={cn(inputClass, border, "h-9")} />
        </FieldShell>
      );
    case "datetime":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <input
            {...aria}
            type="datetime-local"
            value={toLocalInput(value)}
            onChange={(e) => onChange(fromLocalInput(e.target.value))}
            className={cn(inputClass, border, "h-9")}
          />
        </FieldShell>
      );
    case "boolean":
      return (
        <div>
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-medium text-stone-800">
            <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="size-4 rounded border-stone-300 accent-green-700" />
            {f.label}
          </label>
          {f.hint && <span className="block text-xs text-stone-500">{f.hint}</span>}
        </div>
      );
    case "select":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <select {...aria} value={str} onChange={(e) => onChange(e.target.value)} className={cn(inputClass, border, "h-9")}>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </FieldShell>
      );
    case "tags": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      if (f.options)
        return (
          <FieldShell reference={reference} field={f} id={id} error={error} as="fieldset">
            <div className="flex flex-wrap gap-2">
              {f.options.map((o) => (
                <label key={o} className="flex items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    checked={arr.includes(o)}
                    onChange={(e) => onChange(e.target.checked ? [...arr, o] : arr.filter((x) => x !== o))}
                    className="accent-green-700"
                  />
                  {o}
                </label>
              ))}
            </div>
          </FieldShell>
        );
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <TagInput id={id} value={arr} onChange={onChange} max={f.max} invalid={Boolean(error)} />
        </FieldShell>
      );
    }
    case "lines": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      return (
        <FieldShell reference={reference} field={f} id={id} error={error}>
          <LinesInput aria={aria} value={arr} onChange={onChange} border={border} />
        </FieldShell>
      );
    }
    case "image":
    case "video":
    case "file":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error} as="fieldset">
          <MediaInput kind={f.type} value={(value as MediaValue | null) ?? null} onChange={onChange} />
        </FieldShell>
      );
    case "gallery":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error} as="fieldset">
          <GalleryInput value={Array.isArray(value) ? (value as MediaValue[]) : []} onChange={onChange} max={f.max ?? 30} />
        </FieldShell>
      );
    case "link": {
      const v = (value as LinkValue | null) ?? { label: "", href: "" };
      return (
        <FieldShell reference={reference} field={f} id={id} error={error} as="fieldset">
          <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr]">
            <input
              aria-label={`${f.label}: button text`}
              placeholder="Button text"
              value={v.label}
              maxLength={80}
              onChange={(e) => onChange({ ...v, label: e.target.value })}
              className={cn(inputClass, border, "h-9")}
            />
            <input
              aria-label={`${f.label}: link`}
              placeholder="/donate or https://…"
              value={v.href}
              maxLength={500}
              onChange={(e) => onChange({ ...v, href: e.target.value })}
              className={cn(inputClass, border, "h-9")}
            />
          </div>
        </FieldShell>
      );
    }
    case "list":
      return (
        <FieldShell reference={reference} field={f} id={id} error={error} as="fieldset">
          <ListInput
            field={f}
            value={Array.isArray(value) ? (value as Doc[]) : []}
            onChange={onChange}
            errors={errors}
            path={`${key}.`}
            reference={translating ? (Array.isArray(reference) ? (reference as Doc[]) : []) : undefined}
          />
        </FieldShell>
      );
  }
}

function Counter({ n, max }: { n: number; max: number }) {
  return <span className={cn("mt-1 block text-right text-[0.7rem] tabular-nums", n > max ? "text-red-700" : "text-stone-400")}>{`${n}/${max}`}</span>;
}

function LinesInput({ aria, value, onChange, border }: { aria: object; value: string[]; onChange: (v: unknown) => void; border: string }) {
  // Keep the raw text while typing so blank lines don't vanish mid-edit.
  const [text, setText] = useState(value.join("\n"));
  return (
    <textarea
      {...aria}
      value={text}
      rows={Math.min(10, Math.max(3, value.length + 1))}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean));
      }}
      className={cn(inputClass, border, "py-2 leading-relaxed")}
    />
  );
}

function TagInput({ id, value, onChange, max = 50, invalid }: { id: string; value: string[]; onChange: (v: unknown) => void; max?: number; invalid?: boolean }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const next = raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !value.includes(s));
    if (next.length) onChange([...value, ...next].slice(0, max));
    setDraft("");
  };
  return (
    <div className={cn("flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border bg-white px-2 py-1 focus-within:border-stone-500", invalid ? "border-red-500" : "border-stone-300")}>
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-sm text-stone-800">
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="text-stone-500 hover:text-stone-900">
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft && add(draft)}
        placeholder={value.length ? "" : "Type and press Enter"}
        className="h-7 min-w-24 flex-1 border-0 bg-transparent text-sm focus:outline-none"
      />
    </div>
  );
}

function MediaInput({ kind, value, onChange }: { kind: MediaKind; value: MediaValue | null; onChange: (v: unknown) => void }) {
  const [open, setOpen] = useState(false);
  const isImage = kind === "image" || (value?.mime?.startsWith("image/") ?? /\.(jpe?g|png|webp|avif|gif|svg)(\?|$)/i.test(value?.src ?? ""));
  return (
    <div className="rounded-lg border border-stone-300 bg-white p-2.5">
      {value ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value.src} alt="" className="h-28 w-full rounded-md bg-stone-100 object-cover sm:w-40" />
          ) : (
            <a href={value.src} target="_blank" rel="noopener" className="grid h-28 w-full place-items-center rounded-md bg-stone-100 text-xs break-all text-stone-600 underline sm:w-40">
              {decodeURIComponent(value.src.split("/").pop()?.split("?")[0] ?? "File")}
            </a>
          )}
          <div className="min-w-0 flex-1 space-y-2">
            {isImage && (
              <label className="block text-xs font-medium text-stone-700">
                Alt text <span className="font-normal text-stone-500">(describe the photo for screen readers)</span>
                <input
                  value={value.alt}
                  maxLength={300}
                  onChange={(e) => onChange({ ...value, alt: e.target.value })}
                  className={cn(inputClass, "mt-1 h-8 border-stone-300")}
                />
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setOpen(true)} className={buttonClass("secondary", "sm")}>
                Replace
              </button>
              <button type="button" onClick={() => onChange(null)} className={buttonClass("ghost", "sm")}>
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex h-20 w-full items-center justify-center gap-2 rounded-md border border-dashed border-stone-300 text-sm text-stone-600 hover:bg-stone-50">
          <ImageIcon aria-hidden="true" className="size-4" /> Choose {kind === "image" ? "an image" : kind === "video" ? "a video" : "a file"}
        </button>
      )}
      <MediaPicker open={open} kind={kind} onClose={() => setOpen(false)} onPick={(m) => onChange({ ...m, alt: m.alt || value?.alt || "" })} />
    </div>
  );
}

function GalleryInput({ value, onChange, max }: { value: MediaValue[]; onChange: (v: unknown) => void; max: number }) {
  const [open, setOpen] = useState(false);
  const move = (i: number, d: number) => {
    const next = [...value];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <div className="rounded-lg border border-stone-300 bg-white p-2.5">
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {value.map((m, i) => (
          <li key={`${m.src}-${i}`} className="overflow-hidden rounded-md border border-stone-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.src} alt="" className="aspect-[4/3] w-full bg-stone-100 object-cover" />
            <input
              aria-label={`Photo ${i + 1} alt text`}
              placeholder="Alt text"
              value={m.alt}
              onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))}
              className="h-7 w-full border-t border-stone-200 px-2 text-xs focus:outline-none"
            />
            <div className="flex justify-between border-t border-stone-200 px-1 py-0.5">
              <span className="flex">
                <IconBtn label="Move earlier" onClick={() => move(i, -1)} disabled={i === 0} icon={ArrowUp} />
                <IconBtn label="Move later" onClick={() => move(i, 1)} disabled={i === value.length - 1} icon={ArrowDown} />
              </span>
              <IconBtn label="Remove photo" onClick={() => onChange(value.filter((_, j) => j !== i))} icon={Trash2} />
            </div>
          </li>
        ))}
        {value.length < max && (
          <li>
            <button type="button" onClick={() => setOpen(true)} className="grid aspect-[4/3] w-full place-items-center rounded-md border border-dashed border-stone-300 text-sm text-stone-600 hover:bg-stone-50">
              <span className="flex items-center gap-1.5">
                <Plus aria-hidden="true" className="size-4" /> Add photo
              </span>
            </button>
          </li>
        )}
      </ul>
      <MediaPicker open={open} kind="image" onClose={() => setOpen(false)} onPick={(m) => onChange([...value, m].slice(0, max))} />
    </div>
  );
}

function IconBtn({ label, onClick, disabled, icon: Icon }: { label: string; onClick: () => void; disabled?: boolean; icon: typeof Plus }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled} className="grid size-7 place-items-center rounded text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-30">
      <Icon aria-hidden="true" className="size-3.5" />
    </button>
  );
}

function ListInput({
  field,
  value: raw,
  onChange,
  errors,
  path,
  reference,
}: {
  field: Extract<Field, { type: "list" }>;
  value: Doc[];
  onChange: (v: unknown) => void;
  errors: Record<string, string>;
  path: string;
  /** English items (translation mode): the list mirrors them one to one. */
  reference?: Doc[];
}) {
  const value = reference ? reference.map((_, i) => raw[i] ?? emptyDoc(field.fields)) : raw;
  const [open, setOpen] = useState<number | null>(value.length === 1 ? 0 : null);
  const max = field.max ?? 50;
  const move = (i: number, d: number) => {
    const next = [...value];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
    if (open === i) setOpen(i + d);
  };
  const titleOf = (item: Doc, i: number) => {
    const pick = (d: Doc | undefined) => (d ? (field.titleField ? d[field.titleField] : Object.values(d).find((v) => typeof v === "string" && v)) : undefined);
    const t = pick(item) || pick(reference?.[i]);
    const label = typeof t === "object" && t && "label" in t ? (t as { label?: unknown }).label : t;
    return typeof label === "string" && label.trim() ? label.replace(/<[^>]+>/g, " ").slice(0, 80) : `${field.itemLabel} ${i + 1}`;
  };
  return (
    <div className="space-y-2">
      {value.map((item, i) => {
        const hasError = Object.keys(errors).some((k) => k.startsWith(`${path}${i}.`));
        const expanded = open === i;
        return (
          <div key={i} className={cn("rounded-lg border bg-white", hasError ? "border-red-400" : "border-stone-200")}>
            <div className="flex items-center gap-1 px-2 py-1.5">
              <button type="button" onClick={() => setOpen(expanded ? null : i)} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-1 text-left text-sm font-medium text-stone-800 hover:bg-stone-50">
                <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-stone-400 transition-transform", !expanded && "-rotate-90")} />
                <span className="truncate">{titleOf(item, i)}</span>
                {hasError && <span className="shrink-0 text-xs font-normal text-red-700">Needs attention</span>}
              </button>
              {!reference && (
                <>
              <IconBtn label="Move up" onClick={() => move(i, -1)} disabled={i === 0} icon={ArrowUp} />
              <IconBtn label="Move down" onClick={() => move(i, 1)} disabled={i === value.length - 1} icon={ArrowDown} />
              <IconBtn
                label="Duplicate"
                onClick={() => {
                  if (value.length >= max) return;
                  const next = [...value];
                  next.splice(i + 1, 0, structuredClone(item));
                  onChange(next);
                }}
                disabled={value.length >= max}
                icon={Copy}
              />
              <IconBtn
                label="Remove"
                onClick={() => {
                  if (window.confirm(`Remove “${titleOf(item, i)}”?`)) {
                    onChange(value.filter((_, j) => j !== i));
                    setOpen(null);
                  }
                }}
                icon={Trash2}
              />
                </>
              )}
            </div>
            {expanded && (
              <div className="border-t border-stone-200 p-3 sm:p-4">
                <FieldEditor
                  fields={field.fields}
                  value={item}
                  onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))}
                  errors={errors}
                  path={`${path}${i}.`}
                  reference={reference ? (reference[i] ?? {}) : undefined}
                />
              </div>
            )}
          </div>
        );
      })}
      {reference ? (
        value.length === 0 && <p className="text-xs text-stone-500">Nothing to translate here yet.</p>
      ) : value.length < max ? (
        <button
          type="button"
          onClick={() => {
            onChange([...value, emptyDoc(field.fields)]);
            setOpen(value.length);
          }}
          className={buttonClass("secondary", "sm")}
        >
          <Plus aria-hidden="true" /> Add {field.itemLabel.toLowerCase()}
        </button>
      ) : (
        <p className="text-xs text-stone-500">Maximum of {max} reached.</p>
      )}
    </div>
  );
}
