"use server";

import { updateTag } from "next/cache";
import { assertStaff, PermissionError } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { mapRichText, validateDoc, type Doc } from "@/lib/content/fields";
import { contentDef, type ContentDef } from "@/lib/content/registry";
import { isSectionType, SECTION_TYPES, type HomeSection } from "@/lib/content/home-schema";
import { sanitizeRichText } from "@/lib/content/sanitize";
import { contentTag } from "@/lib/content/store";
import { translationDef } from "@/lib/content/translation-defs";

/** A content key's definition, including translations ("about@ar", "home@ar", "entry:…@ar"). */
async function resolveDef(key: string): Promise<ContentDef | null> {
  return contentDef(key) ?? (key.includes("@") ? await translationDef(key) : null);
}

export interface SaveResult {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
}

type Intent = "draft" | "publish" | "schedule";

function validateHome(input: unknown): { value: Doc; errors: Record<string, string> } {
  const raw = (input as { sections?: unknown })?.sections;
  const errors: Record<string, string> = {};
  const seenSingle = new Set<string>();
  const seenIds = new Set<string>();
  const sections: HomeSection[] = [];
  for (const [i, s] of (Array.isArray(raw) ? raw : []).slice(0, 40).entries()) {
    const sec = s as Partial<HomeSection>;
    if (!isSectionType(sec?.type)) continue;
    const def = SECTION_TYPES[sec.type];
    if (def.single) {
      if (seenSingle.has(sec.type)) continue;
      seenSingle.add(sec.type);
    }
    let id = String(sec.id ?? "").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || `${sec.type}-${i}`;
    while (seenIds.has(id)) id = `${id}-${i}`;
    seenIds.add(id);
    const r = validateDoc(def.fields as never, sec.content, `sections.${i}.`);
    Object.assign(errors, r.errors);
    sections.push({
      id,
      type: sec.type,
      visible: sec.visible !== false,
      label: String(sec.label ?? "").trim().slice(0, 60) || def.label,
      content: mapRichText(def.fields as never, r.value, sanitizeRichText),
    });
  }
  if (!sections.length) errors.sections = "The homepage needs at least one section.";
  return { value: { sections } as unknown as Doc, errors };
}

function validate(def: ContentDef, input: unknown) {
  if (def.key === "home") return validateHome(input);
  const r = validateDoc(def.fields, input);
  return { value: mapRichText(def.fields, r.value, sanitizeRichText), errors: r.errors };
}

async function authorize(def: ContentDef, intent: Intent | "discard") {
  const staff = await assertStaff(def.permission);
  if (intent !== "draft" && !can(staff.role, "content.publish") && def.permission === "content.edit") {
    // Content owned by another permission (payments, automations, SEO, settings,
    // programmes, events, campaigns — and their translations) is published by
    // whoever may edit it; website copy needs content.publish.
    throw new PermissionError("content.publish");
  }
  return staff;
}

/** Save the editor's document as a draft, publish it now, or schedule it. */
export async function saveContent(key: string, json: string, intent: Intent, scheduleAt?: string | null): Promise<SaveResult> {
  const def = await resolveDef(key);
  if (!def) return { ok: false, message: "Unknown content." };
  let staff;
  try {
    staff = await authorize(def, intent);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Not allowed." };
  }

  let input: unknown;
  try {
    input = JSON.parse(json);
  } catch {
    return { ok: false, message: "The form data was malformed. Reload and try again." };
  }
  const { value, errors } = validate(def, input);
  if (Object.keys(errors).length && intent !== "draft") {
    return { ok: false, message: "Please fix the highlighted fields before publishing.", errors };
  }

  let when: string | null = null;
  if (intent === "schedule") {
    const t = scheduleAt ? Date.parse(scheduleAt) : NaN;
    if (!Number.isFinite(t) || t < Date.now() + 60_000) return { ok: false, message: "Choose a publish time at least a minute in the future." };
    when = new Date(t).toISOString();
  }

  const db = createSupabaseAdmin();
  const { data: before } = await db.from("site_content").select("draft, published, scheduled_at").eq("key", key).maybeSingle();
  const now = new Date().toISOString();
  const row: Record<string, unknown> = { key, draft: value, updated_at: now, updated_by: staff.id };
  if (intent === "publish") Object.assign(row, { published: value, published_at: now, published_by: staff.id, scheduled_at: null });
  if (intent === "schedule") row.scheduled_at = when;
  if (intent === "draft") {
    const due = before?.scheduled_at && Date.parse(before.scheduled_at) <= Date.now();
    // A schedule that already fired is live: record it as published before overwriting the draft.
    if (due) Object.assign(row, { published: before.draft, published_at: before.scheduled_at, scheduled_at: null });
    else row.scheduled_at = before?.scheduled_at ?? null;
  }

  const { error } = await db.from("site_content").upsert(row, { onConflict: "key" });
  if (error) return { ok: false, message: `Couldn’t save: ${error.message}` };

  if (intent !== "draft") updateTag(contentTag(key));
  await audit(staff, {
    action: `content.${intent}`,
    entity: "site_content",
    entityId: key,
    summary: `${intent === "publish" ? "Published" : intent === "schedule" ? `Scheduled for ${when}` : "Saved draft of"} ${def.label}`,
    before: intent === "publish" ? (before?.published ?? null) : null,
    after: intent === "publish" ? value : null,
  });

  const warn = Object.keys(errors).length ? " Some fields still need attention before you can publish." : "";
  return {
    ok: true,
    message: intent === "publish" ? "Published. The live site is updated." : intent === "schedule" ? "Scheduled." : `Draft saved.${warn}`,
    errors,
  };
}

/** Throw away the draft (back to the live version) and cancel any schedule. */
export async function discardDraft(key: string): Promise<SaveResult> {
  const def = await resolveDef(key);
  if (!def) return { ok: false, message: "Unknown content." };
  const staff = await assertStaff(def.permission);
  const db = createSupabaseAdmin();
  const { data } = await db.from("site_content").select("published").eq("key", key).maybeSingle();
  if (!data) return { ok: true, message: "Nothing to discard." };
  const { error } = await db.from("site_content").update({ draft: data.published, scheduled_at: null, updated_at: new Date().toISOString(), updated_by: staff.id }).eq("key", key);
  if (error) return { ok: false, message: error.message };
  updateTag(contentTag(key));
  await audit(staff, { action: "content.discard", entity: "site_content", entityId: key, summary: `Discarded draft of ${def.label}` });
  return { ok: true, message: "Draft discarded." };
}

/** Cancel a pending scheduled publish (the draft is kept). */
export async function cancelSchedule(key: string): Promise<SaveResult> {
  const def = await resolveDef(key);
  if (!def) return { ok: false, message: "Unknown content." };
  const staff = await assertStaff(def.permission);
  const { error } = await createSupabaseAdmin().from("site_content").update({ scheduled_at: null }).eq("key", key);
  if (error) return { ok: false, message: error.message };
  updateTag(contentTag(key));
  await audit(staff, { action: "content.unschedule", entity: "site_content", entityId: key, summary: `Cancelled scheduled publish of ${def.label}` });
  return { ok: true, message: "Schedule cancelled. The draft is kept." };
}
