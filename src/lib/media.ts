import { supabaseUrl } from "@/lib/supabase/env";

export const MEDIA_BUCKET = "media";

/** Public URL of a media-library object; `version` busts caches after a replace. */
export function mediaUrl(path: string, version = 1) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl}/storage/v1/object/public/${MEDIA_BUCKET}/${encoded}${version > 1 ? `?v=${version}` : ""}`;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
