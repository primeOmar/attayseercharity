"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { assertStaff, PermissionError, type Staff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { COLLECTIONS, isCollectionKey, RESERVED_SLUGS, SEO_FIELDS, type CollectionDef, type CollectionKey } from "@/lib/content/collections";
import { mapRichText, validateDoc } from "@/lib/content/fields";
import { sanitizeRichText } from "@/lib/content/sanitize";
import { entriesTag } from "@/lib/content/store";
import { slugify } from "@/lib/utils";

export interface EntryResult {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
  id?: string;
}

const STATUSES = ["draft", "published", "scheduled", "archived"] as const;
type EntryStatus = (typeof STATUSES)[number];

function def(collection: string): CollectionDef & { key: CollectionKey } {
  if (!isCollectionKey(collection)) throw new Error("Unknown collection.");
  return COLLECTIONS[collection] as CollectionDef & { key: CollectionKey };
}

/** Content editors' collections need content.publish to go live; the others are published by their owners. */
function mayPublish(staff: Staff, d: CollectionDef) {
  return d.permission !== "content.edit" || can(staff.role, "content.publish");
}

function refresh(collection: string) {
  updateTag(entriesTag(collection));
}

/** Create or update an entry from the editor. */
export async function saveEntry(collection: string, id: string | null, json: string): Promise<EntryResult> {
  let d;
  let staff: Staff;
  try {
    d = def(collection);
    staff = await assertStaff(d.permission);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Not allowed." };
  }

  let input: Record<string, unknown>;
  try {
    input = JSON.parse(json);
  } catch {
    return { ok: false, message: "The form data was malformed. Reload and try again." };
  }

  const errors: Record<string, string> = {};
  const title = String(input.title ?? "").trim().slice(0, 200);
  if (!title) errors.title = "Required.";
  let slug = slugify(String(input.slug ?? "") || title).slice(0, 80);
  if (!slug) errors.slug = "Add a web address.";
  if (collection === "pages" && RESERVED_SLUGS.has(slug)) errors.slug = "That address is used by a built-in page. Choose another.";
  const status = (STATUSES as readonly string[]).includes(String(input.status)) ? (input.status as EntryStatus) : "draft";
  const publishAt = input.publish_at ? new Date(String(input.publish_at)) : null;
  if (status === "scheduled" && (!publishAt || Number.isNaN(publishAt.getTime()))) errors.publish_at = "Choose when to publish.";

  const data = validateDoc(d.fields, input.data);
  Object.assign(errors, data.errors);
  const seo = d.seo ? validateDoc(SEO_FIELDS, input.seo, "seo.") : { value: {}, errors: {} };
  Object.assign(errors, seo.errors);

  const goingLive = status === "published" || status === "scheduled";
  if (goingLive && !mayPublish(staff, d)) return { ok: false, message: new PermissionError("content.publish").message };
  if (collection === "testimonials" && goingLive && data.value.consent !== true) {
    errors["consent"] = "Testimonials can only be published with written consent on file.";
  }
  // Drafts may be saved incomplete; anything going live must be valid.
  const blocking = goingLive ? errors : Object.fromEntries(Object.entries(errors).filter(([k]) => k === "title" || k === "slug"));
  if (Object.keys(blocking).length) return { ok: false, message: "Please fix the highlighted fields.", errors };

  const db = createSupabaseAdmin();
  const { data: clash } = await db.from("entries").select("id").eq("collection", collection).eq("slug", slug).neq("id", id ?? "00000000-0000-0000-0000-000000000000").maybeSingle();
  if (clash) {
    if (id) return { ok: false, message: "Another item already uses that web address.", errors: { slug: "Already in use." } };
    slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const before = id ? (await db.from("entries").select("*").eq("id", id).maybeSingle()).data : null;
  if (id && !before) return { ok: false, message: "This item no longer exists." };

  const now = new Date().toISOString();
  const row = {
    collection,
    slug,
    title,
    status,
    data: mapRichText(d.fields, data.value, sanitizeRichText),
    seo: seo.value,
    featured: input.featured === true,
    publish_at: status === "scheduled" ? publishAt!.toISOString() : null,
    published_at: status === "published" ? (before?.status === "published" ? before.published_at : now) : status === "scheduled" ? publishAt!.toISOString() : (before?.published_at ?? null),
    updated_at: now,
    updated_by: staff.id,
  };

  let savedId = id;
  if (id) {
    const { error } = await db.from("entries").update(row).eq("id", id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { data: last } = await db.from("entries").select("sort_order").eq("collection", collection).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data: created, error } = await db
      .from("entries")
      .insert({ ...row, sort_order: ((last?.sort_order as number) ?? 0) + 1, created_by: staff.id })
      .select("id")
      .single();
    if (error) return { ok: false, message: error.message };
    savedId = created.id as string;
  }

  refresh(collection);
  await audit(staff, {
    action: id ? `${collection}.update` : `${collection}.create`,
    entity: "entries",
    entityId: savedId,
    summary: `${id ? "Updated" : "Created"} ${d.singular.toLowerCase()} “${title}” (${status})`,
    before: before ? { status: before.status, title: before.title, slug: before.slug } : null,
    after: { status, title, slug },
  });

  const warn = Object.keys(errors).length ? " Some fields still need attention before it can be published." : "";
  const msg = { draft: "Draft saved.", published: "Published.", scheduled: "Scheduled.", archived: "Archived — hidden from the website." }[status];
  return { ok: true, message: msg + warn, id: savedId ?? undefined, errors };
}

async function formCtx(form: FormData) {
  const collection = String(form.get("collection") ?? "");
  const d = def(collection);
  const staff = await assertStaff(d.permission);
  return { collection, d, staff, id: String(form.get("id") ?? ""), db: createSupabaseAdmin() };
}
const back = (collection: string, msg: string, kind: "ok" | "error" = "ok") => redirect(`/admin/${collection}?${kind}=${encodeURIComponent(msg)}`);

export async function deleteEntry(form: FormData) {
  const { collection, d, staff, id, db } = await formCtx(form);
  const { data: before } = await db.from("entries").select("*").eq("id", id).maybeSingle();
  if (!before) back(collection, "Already deleted.");
  if (collection === "events") {
    const { count } = await db.from("event_registrations").select("id", { count: "exact", head: true }).eq("event_id", id);
    if (count) back(collection, `This event has ${count} registration(s). Archive it instead so the records are kept.`, "error");
  }
  const { error } = await db.from("entries").delete().eq("id", id);
  if (error) back(collection, error.message, "error");
  refresh(collection);
  await audit(staff, { action: `${collection}.delete`, entity: "entries", entityId: id, summary: `Deleted ${d.singular.toLowerCase()} “${before!.title}”`, before });
  back(collection, `Deleted “${before!.title}”.`);
}

export async function setEntryStatus(form: FormData) {
  const { collection, d, staff, id, db } = await formCtx(form);
  const status = String(form.get("status"));
  if (!["draft", "published", "archived"].includes(status)) back(collection, "Invalid status.", "error");
  if (status === "published" && !mayPublish(staff, d)) back(collection, new PermissionError("content.publish").message, "error");
  const { data: before } = await db.from("entries").select("title, status, data, published_at").eq("id", id).maybeSingle();
  if (!before) back(collection, "Not found.", "error");
  if (status === "published") {
    const v = validateDoc(d.fields, before!.data);
    if (Object.keys(v.errors).length) redirect(`/admin/${collection}/edit?id=${id}&error=${encodeURIComponent("Complete the required fields before publishing.")}`);
    if (collection === "testimonials" && (before!.data as Record<string, unknown>).consent !== true) back(collection, "Record written consent before publishing a testimonial.", "error");
  }
  const { error } = await db
    .from("entries")
    .update({ status, publish_at: null, published_at: status === "published" ? (before!.published_at ?? new Date().toISOString()) : before!.published_at, updated_at: new Date().toISOString(), updated_by: staff.id })
    .eq("id", id);
  if (error) back(collection, error.message, "error");
  refresh(collection);
  await audit(staff, { action: `${collection}.status`, entity: "entries", entityId: id, summary: `${before!.title}: ${before!.status} → ${status}` });
  back(collection, `“${before!.title}” is now ${status}.`);
}

export async function duplicateEntry(form: FormData) {
  const { collection, d, staff, id, db } = await formCtx(form);
  const { data: src } = await db.from("entries").select("*").eq("id", id).maybeSingle();
  if (!src) back(collection, "Not found.", "error");
  const { data: created, error } = await db
    .from("entries")
    .insert({
      collection,
      slug: `${src!.slug}-copy-${Math.random().toString(36).slice(2, 6)}`,
      title: `${src!.title} (copy)`.slice(0, 200),
      status: "draft",
      data: src!.data,
      seo: src!.seo,
      featured: false,
      sort_order: (src!.sort_order as number) + 1,
      created_by: staff.id,
      updated_by: staff.id,
    })
    .select("id")
    .single();
  if (error) back(collection, error.message, "error");
  await audit(staff, { action: `${collection}.duplicate`, entity: "entries", entityId: created!.id as string, summary: `Duplicated ${d.singular.toLowerCase()} “${src!.title}”` });
  redirect(`/admin/${collection}/edit?id=${created!.id}&ok=${encodeURIComponent("Copy created as a draft.")}`);
}

/** Manual ordering: swap with the neighbour above/below. */
export async function moveEntry(form: FormData) {
  const { collection, staff, id, db } = await formCtx(form);
  const dir = form.get("dir") === "up" ? "up" : "down";
  const { data: rows } = await db.from("entries").select("id, sort_order, title").eq("collection", collection).neq("status", "archived").order("sort_order").order("created_at");
  const list = rows ?? [];
  // Normalise first so equal sort_orders can't make a swap a no-op.
  const ordered = list.map((r, i) => ({ ...r, sort_order: i + 1 }));
  const i = ordered.findIndex((r) => r.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ordered.length) back(collection, "Already at the edge.");
  [ordered[i].sort_order, ordered[j].sort_order] = [ordered[j].sort_order, ordered[i].sort_order];
  for (const r of ordered) {
    const orig = list.find((x) => x.id === r.id);
    if (orig?.sort_order !== r.sort_order) await db.from("entries").update({ sort_order: r.sort_order }).eq("id", r.id);
  }
  refresh(collection);
  await audit(staff, { action: `${collection}.reorder`, entity: "entries", entityId: id, summary: `Moved “${ordered[i].title}” ${dir}` });
  redirect(`/admin/${collection}?sort=order`);
}

/** First use: copy the website's original hand-written items into the collection (as published). */
export async function importSeed(form: FormData) {
  const { collection, d, staff, db } = await formCtx(form);
  if (!d.seed) back(collection, "Nothing to import.", "error");
  const { count } = await db.from("entries").select("id", { count: "exact", head: true }).eq("collection", collection);
  if (count) back(collection, "This list already has items; import is only for an empty list.", "error");
  const now = new Date().toISOString();
  const rows = d.seed!().map((s, i) => ({
    collection,
    slug: slugify(s.slug),
    title: s.title,
    status: "published",
    data: mapRichText(d.fields, validateDoc(d.fields, s.data).value, sanitizeRichText),
    seo: {},
    featured: Boolean(s.featured),
    sort_order: i + 1,
    published_at: now,
    created_by: staff.id,
    updated_by: staff.id,
  }));
  const { error } = await db.from("entries").insert(rows);
  if (error) back(collection, error.message, "error");
  refresh(collection);
  await audit(staff, { action: `${collection}.import`, entity: "entries", summary: `Imported ${rows.length} existing ${d.label.toLowerCase()} from the website` });
  back(collection, `Imported ${rows.length} item(s). The website shows exactly the same content, now editable here.`);
}
