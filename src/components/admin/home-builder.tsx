"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Copy, Eye, EyeOff, GripVertical, Plus, RotateCcw, Trash2 } from "lucide-react";
import type { Doc, Field } from "@/lib/content/fields";
import { SECTION_DEFAULTS, SECTION_TYPES, type HomeSection, type SectionType } from "@/lib/content/home-schema";
import { cn } from "@/lib/utils";
import { ContentEditor, type ContentStatus } from "./content-editor";
import { FieldEditor } from "./field-editor";
import { buttonClass } from "./ui";

const newId = (type: string) => `${type}-${Math.random().toString(36).slice(2, 8)}`;

export function HomeEditor(props: { initial: Doc; status: ContentStatus; canPublish: boolean }) {
  return (
    <ContentEditor contentKey="home" previewPath="/" {...props}>
      {({ value, onChange, errors }) => (
        <SectionManager
          sections={((value.sections as HomeSection[]) ?? []).filter((s) => s.type in SECTION_TYPES)}
          onChange={(sections) => onChange({ ...value, sections })}
          errors={errors}
        />
      )}
    </ContentEditor>
  );
}

function SectionManager({ sections, onChange, errors }: { sections: HomeSection[]; onChange: (s: HomeSection[]) => void; errors: Record<string, string> }) {
  const [open, setOpen] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);

  const update = (i: number, patch: Partial<HomeSection>) => onChange(sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= sections.length || from === to) return;
    const next = [...sections];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  };
  const present = new Set(sections.map((s) => s.type));
  const addable = (Object.keys(SECTION_TYPES) as SectionType[]).filter((t) => !SECTION_TYPES[t].single || !present.has(t));

  return (
    <div>
      <p className="mb-3 text-sm text-stone-600">
        Drag sections (or use the arrows) to reorder. Hidden sections stay saved but aren’t shown to visitors. Changes go live when you publish.
      </p>
      {errors.sections && <p className="mb-3 text-sm font-medium text-red-700">{errors.sections}</p>}
      <ol className="space-y-2">
        {sections.map((s, i) => {
          const def = SECTION_TYPES[s.type];
          const expanded = open === s.id;
          const hasError = Object.keys(errors).some((k) => k.startsWith(`sections.${i}.`));
          return (
            <li
              key={s.id}
              draggable={!expanded}
              onDragStart={(e) => {
                setDrag(i);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                if (drag === null) return;
                e.preventDefault();
                setOver(i);
              }}
              onDragLeave={() => setOver((o) => (o === i ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                if (drag !== null) move(drag, i);
                setDrag(null);
                setOver(null);
              }}
              onDragEnd={() => {
                setDrag(null);
                setOver(null);
              }}
              className={cn(
                "rounded-xl border bg-white transition-shadow",
                hasError ? "border-red-400" : "border-stone-200",
                over === i && drag !== i && "ring-2 ring-green-700/40",
                drag === i && "opacity-50",
                !s.visible && "bg-stone-50",
              )}
            >
              <div className="flex items-center gap-1.5 px-2 py-2 sm:px-3">
                <GripVertical aria-hidden="true" className="size-4 shrink-0 cursor-grab text-stone-400" />
                <span className="grid size-7 shrink-0 place-items-center rounded-md bg-stone-100 text-xs font-semibold text-stone-500 tabular-nums">{i + 1}</span>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : s.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-stone-50"
                >
                  <span className="min-w-0">
                    <span className={cn("block truncate text-sm font-semibold", s.visible ? "text-stone-900" : "text-stone-500")}>{s.label || def.label}</span>
                    <span className="block truncate text-xs text-stone-500">
                      {def.label}
                      {!s.visible && " · hidden"}
                      {hasError && <span className="text-red-700"> · needs attention</span>}
                    </span>
                  </span>
                  <ChevronDown aria-hidden="true" className={cn("ml-auto size-4 shrink-0 text-stone-400 transition-transform", !expanded && "-rotate-90")} />
                </button>
                <Tool label={s.visible ? "Hide section" : "Show section"} onClick={() => update(i, { visible: !s.visible })} icon={s.visible ? Eye : EyeOff} active={!s.visible} />
                <Tool label="Move up" onClick={() => move(i, i - 1)} disabled={i === 0} icon={ArrowUp} />
                <Tool label="Move down" onClick={() => move(i, i + 1)} disabled={i === sections.length - 1} icon={ArrowDown} />
                {!def.single && (
                  <Tool
                    label="Duplicate"
                    onClick={() => {
                      const next = [...sections];
                      next.splice(i + 1, 0, { ...structuredClone(s), id: newId(s.type), label: `${s.label || def.label} (copy)` });
                      onChange(next);
                    }}
                    icon={Copy}
                  />
                )}
                {!def.single && (
                  <Tool
                    label="Delete section"
                    onClick={() => window.confirm(`Delete “${s.label || def.label}”? This can be undone by discarding the draft.`) && onChange(sections.filter((_, j) => j !== i))}
                    icon={Trash2}
                  />
                )}
              </div>
              {expanded && (
                <div className="space-y-4 border-t border-stone-200 p-4 sm:p-5">
                  <p className="text-sm text-stone-600">{def.description}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-stone-800">
                      Name in the dashboard
                      <input
                        value={s.label ?? ""}
                        maxLength={60}
                        onChange={(e) => update(i, { label: e.target.value })}
                        className="mt-1.5 h-9 w-full rounded-lg border border-stone-300 px-3 text-sm focus:border-stone-500 focus:outline-none"
                      />
                    </label>
                  </div>
                  <FieldEditor
                    fields={def.fields as unknown as Field[]}
                    value={{ ...SECTION_DEFAULTS[s.type], ...s.content }}
                    onChange={(content) => update(i, { content })}
                    errors={errors}
                    path={`sections.${i}.`}
                  />
                  {sectionNote(s.type)}
                  <div className="border-t border-stone-100 pt-3">
                    <button
                      type="button"
                      onClick={() => window.confirm("Reset this section to the original website content?") && update(i, { content: structuredClone(SECTION_DEFAULTS[s.type]) })}
                      className={buttonClass("ghost", "sm")}
                    >
                      <RotateCcw aria-hidden="true" /> Reset to original content
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-4">
        {adding ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-4">
            <p className="mb-3 text-sm font-medium text-stone-800">Add a section</p>
            {addable.length ? (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {addable.map((t) => (
                  <li key={t}>
                    <button
                      type="button"
                      onClick={() => {
                        const id = SECTION_TYPES[t].single ? t : newId(t);
                        onChange([...sections, { id, type: t, visible: true, label: SECTION_TYPES[t].label, content: structuredClone(SECTION_DEFAULTS[t]) }]);
                        setAdding(false);
                        setOpen(id);
                      }}
                      className="h-full w-full rounded-lg border border-stone-200 p-3 text-left hover:border-stone-300 hover:bg-stone-50"
                    >
                      <span className="block text-sm font-semibold text-stone-900">{SECTION_TYPES[t].label}</span>
                      <span className="mt-0.5 block text-xs text-stone-500">{SECTION_TYPES[t].description}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">Every section type is already on the page.</p>
            )}
            <button type="button" onClick={() => setAdding(false)} className={cn(buttonClass("ghost", "sm"), "mt-3")}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className={buttonClass("secondary")}>
            <Plus aria-hidden="true" /> Add section
          </button>
        )}
      </div>
    </div>
  );
}

/** Where the data for list-driven sections comes from. */
function sectionNote(type: SectionType) {
  const notes: Partial<Record<SectionType, string>> = {
    campaigns: "Campaign cards come from Campaigns: those marked “featured” are shown.",
    programmes: "Programme cards come from Programmes. Mark a programme “Show on the homepage” to feature it.",
    stories: "Stories come from News & stories (the most recent published ones).",
    testimonials: "Quotes come from Testimonials (only published ones with recorded consent).",
    partners: "Logos come from Partners & sponsors.",
  };
  const n = notes[type];
  return n ? <p className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600">{n}</p> : null;
}

function Tool({ label, onClick, disabled, icon: Icon, active }: { label: string; onClick: () => void; disabled?: boolean; icon: typeof Plus; active?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn("grid size-8 shrink-0 place-items-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-30", active && "text-amber-700")}
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}
