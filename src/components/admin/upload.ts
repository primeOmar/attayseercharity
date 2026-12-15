"use client";

import { createClient } from "@supabase/supabase-js";
import { createUpload, finalizeUpload, type MediaItem } from "@/app/admin/media/actions";
import { MEDIA_BUCKET } from "@/lib/media";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

let client: ReturnType<typeof createClient> | null = null;
const storage = () => {
  client ??= createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return client.storage.from(MEDIA_BUCKET);
};

/** Natural size of an image file (null for other kinds). */
function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/**
 * Upload straight from the browser to Supabase Storage with a one-time signed
 * URL (the server checks permission, type and size first), then record it.
 */
export async function uploadFile(file: File, opts: { folder?: string; replaceId?: string } = {}): Promise<MediaItem> {
  const { path, token } = await createUpload({ fileName: file.name, mime: file.type, size: file.size, folder: opts.folder, replaceId: opts.replaceId });
  const { error } = await storage().uploadToSignedUrl(path, token, file, { contentType: file.type, upsert: Boolean(opts.replaceId) });
  if (error) throw new Error(error.message);
  const dims = await imageSize(file);
  return finalizeUpload({
    path,
    fileName: file.name,
    mime: file.type,
    size: file.size,
    width: dims?.width ?? null,
    height: dims?.height ?? null,
    folder: opts.folder,
    replaceId: opts.replaceId,
  });
}

export { formatBytes } from "@/lib/media";
