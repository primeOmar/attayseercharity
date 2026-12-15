"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { MEDIA_BUCKET as BUCKET, mediaUrl } from "@/lib/media";

export interface MediaItem {
  id: string;
  path: string;
  url: string;
  file_name: string;
  title: string;
  folder: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string;
  caption: string;
  version: number;
  created_at: string;
}

const MAX_BYTES = 50 * 1024 * 1024;
const READ = async () => {
  try {
    return await assertStaff("content.edit");
  } catch {
    return assertStaff("media.manage");
  }
};
const ALLOWED = /^(image\/(jpeg|png|webp|avif|gif|svg\+xml)|video\/(mp4|webm)|application\/pdf)$/;

function toItem(r: Omit<MediaItem, "url">): MediaItem {
  return { ...r, url: mediaUrl(r.path, r.version) };
}

const cleanFolder = (f: unknown) =>
  String(f ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, "-")
    .replace(/^\/+|\/+$/g, "")
    .slice(0, 60);

/** Library listing for the picker and the media page. */
export async function listMedia({ q = "", type = "", folder = "", limit = 60, offset = 0 } = {}) {
  await READ();
  let query = createSupabaseAdmin().from("media").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  if (q) query = query.or(`title.ilike.%${q.replace(/[%,()]/g, " ")}%,file_name.ilike.%${q.replace(/[%,()]/g, " ")}%,alt.ilike.%${q.replace(/[%,()]/g, " ")}%`);
  if (type === "image") query = query.like("mime", "image/%");
  if (type === "video") query = query.like("mime", "video/%");
  if (type === "document") query = query.eq("mime", "application/pdf");
  if (folder) query = query.eq("folder", folder);
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  return { items: (data ?? []).map((r) => toItem(r as Omit<MediaItem, "url">)), total: count ?? 0 };
}

export async function listFolders() {
  await READ();
  const { data } = await createSupabaseAdmin().from("media").select("folder").neq("folder", "").limit(2000);
  return [...new Set((data ?? []).map((r) => r.folder as string))].sort();
}

/** Step 1 of an upload: a signed URL the browser uploads to directly (no size limit on our server). */
export async function createUpload(input: { fileName: string; mime: string; size: number; folder?: string; replaceId?: string }) {
  await assertStaff("media.manage");
  if (!ALLOWED.test(input.mime)) throw new Error("That file type isn’t allowed. Use JPG, PNG, WebP, AVIF, GIF, SVG, MP4, WebM or PDF.");
  if (!(input.size > 0 && input.size <= MAX_BYTES)) throw new Error("Files must be smaller than 50 MB.");

  const db = createSupabaseAdmin();
  let path: string;
  if (input.replaceId) {
    const { data } = await db.from("media").select("path, mime").eq("id", input.replaceId).single();
    if (!data) throw new Error("File not found.");
    if (data.mime.split("/")[0] !== input.mime.split("/")[0]) throw new Error("Replace a file with one of the same kind (image with image, etc.).");
    path = data.path as string;
  } else {
    const ext = (input.fileName.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? input.mime.split("/")[1].replace("svg+xml", "svg")).toLowerCase();
    const base = input.fileName.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "file";
    const folder = cleanFolder(input.folder);
    path = `${folder ? `${folder}/` : ""}${new Date().toISOString().slice(0, 7)}/${base}-${randomUUID().slice(0, 8)}.${ext}`;
  }
  const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path, { upsert: Boolean(input.replaceId) });
  if (error || !data) throw new Error(error?.message ?? "Could not start the upload.");
  return { path, token: data.token };
}

/** Step 2: record the uploaded file (or bump its version after a replace). */
export async function finalizeUpload(input: {
  path: string;
  fileName: string;
  mime: string;
  size: number;
  width?: number | null;
  height?: number | null;
  folder?: string;
  alt?: string;
  replaceId?: string;
}): Promise<MediaItem> {
  const staff = await assertStaff("media.manage");
  const db = createSupabaseAdmin();

  if (input.replaceId) {
    const { data: before } = await db.from("media").select("*").eq("id", input.replaceId).single();
    if (!before || before.path !== input.path) throw new Error("File not found.");
    const { data, error } = await db
      .from("media")
      .update({ size: input.size, width: input.width ?? null, height: input.height ?? null, version: (before.version as number) + 1, updated_at: new Date().toISOString() })
      .eq("id", input.replaceId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await audit(staff, { action: "media.replace", entity: "media", entityId: input.replaceId, summary: `Replaced ${before.title}`, before: { size: before.size }, after: { size: input.size } });
    return toItem(data as Omit<MediaItem, "url">);
  }

  // The object must really exist in storage before we record it.
  const dir = input.path.includes("/") ? input.path.slice(0, input.path.lastIndexOf("/")) : "";
  const name = input.path.slice(input.path.lastIndexOf("/") + 1);
  const { data: listed } = await db.storage.from(BUCKET).list(dir, { search: name, limit: 1 });
  if (!listed?.some((o) => o.name === name)) throw new Error("Upload didn’t complete. Please try again.");

  const title = input.fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 120) || "Untitled";
  const { data, error } = await db
    .from("media")
    .insert({
      path: input.path,
      file_name: input.fileName.slice(0, 200),
      title,
      folder: cleanFolder(input.folder),
      mime: input.mime,
      size: input.size,
      width: input.width ?? null,
      height: input.height ?? null,
      alt: (input.alt ?? "").slice(0, 300),
      created_by: staff.id,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await audit(staff, { action: "media.upload", entity: "media", entityId: data.id as string, summary: `Uploaded ${title}` });
  return toItem(data as Omit<MediaItem, "url">);
}

export async function updateMedia(form: FormData) {
  const staff = await assertStaff("media.manage");
  const id = String(form.get("id") ?? "");
  const patch = {
    title: String(form.get("title") ?? "").trim().slice(0, 120) || "Untitled",
    alt: String(form.get("alt") ?? "").trim().slice(0, 300),
    caption: String(form.get("caption") ?? "").trim().slice(0, 500),
    folder: cleanFolder(form.get("folder")),
    updated_at: new Date().toISOString(),
  };
  const db = createSupabaseAdmin();
  const { data: before } = await db.from("media").select("title, alt, caption, folder").eq("id", id).single();
  const { error } = await db.from("media").update(patch).eq("id", id);
  if (error) redirect(`/admin/media?file=${id}&error=${encodeURIComponent(error.message)}`);
  await audit(staff, { action: "media.update", entity: "media", entityId: id, summary: `Edited details of ${patch.title}`, before, after: patch });
  redirect(`/admin/media?file=${id}&ok=${encodeURIComponent("Details saved.")}`);
}

/** Pages and settings that still reference this file (by URL). */
export async function mediaUsage(path: string) {
  await assertStaff("media.manage");
  const db = createSupabaseAdmin();
  const needle = `%${path.replace(/[%_]/g, (c) => `\\${c}`)}%`;
  const [content, entries, projects] = await Promise.all([
    db.from("site_content").select("key").or(`draft::text.ilike.${needle},published::text.ilike.${needle}`).limit(20),
    db.from("entries").select("collection, title, id").or(`data::text.ilike.${needle},seo::text.ilike.${needle}`).limit(20),
    db.from("projects").select("title, id").or(`image_url.ilike.${needle},gallery::text.ilike.${needle}`).limit(20),
  ]);
  return [
    ...(content.data ?? []).map((r) => ({ label: `Website: ${r.key}`, href: "/admin/website" })),
    ...(entries.data ?? []).map((r) => ({ label: `${r.collection}: ${r.title}`, href: `/admin/${r.collection}/edit?id=${r.id}` })),
    ...(projects.data ?? []).map((r) => ({ label: `Campaign: ${r.title}`, href: `/admin/campaigns/edit?id=${r.id}` })),
  ];
}

export async function deleteMedia(form: FormData) {
  const staff = await assertStaff("media.manage");
  const id = String(form.get("id") ?? "");
  const db = createSupabaseAdmin();
  const { data: row } = await db.from("media").select("*").eq("id", id).single();
  if (!row) redirect("/admin/media?error=File+not+found");
  const usage = await mediaUsage(row.path as string);
  if (usage.length && form.get("force") !== "1") {
    redirect(`/admin/media?file=${id}&error=${encodeURIComponent(`Still used in ${usage.length} place(s). Replace it there first, or delete anyway from the file panel.`)}`);
  }
  const { error: storageError } = await db.storage.from(BUCKET).remove([row.path as string]);
  if (storageError) redirect(`/admin/media?file=${id}&error=${encodeURIComponent(storageError.message)}`);
  await db.from("media").delete().eq("id", id);
  await audit(staff, { action: "media.delete", entity: "media", entityId: id, summary: `Deleted ${row.title}`, before: row });
  redirect(`/admin/media?ok=${encodeURIComponent("File deleted.")}`);
}
