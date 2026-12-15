"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { FileText, ImageIcon, Loader2, Search, Upload, Video, X } from "lucide-react";
import { listMedia, type MediaItem } from "@/app/admin/media/actions";
import { builtInImages } from "@/content/images";
import type { MediaValue } from "@/lib/content/fields";
import { cn } from "@/lib/utils";
import { buttonClass } from "./ui";
import { formatBytes, uploadFile } from "./upload";

export type MediaKind = "image" | "video" | "file";

const accept: Record<MediaKind, string> = {
  image: "image/jpeg,image/png,image/webp,image/avif,image/gif,image/svg+xml",
  video: "video/mp4,video/webm",
  file: "application/pdf,image/jpeg,image/png,image/webp",
};
const typeFilter: Record<MediaKind, string> = { image: "image", video: "video", file: "" };

export const toMediaValue = (m: MediaItem): MediaValue => ({
  src: m.url,
  alt: m.alt || "",
  width: m.width ?? 1600,
  height: m.height ?? 1000,
  mime: m.mime,
});

/** Dialog for choosing (or uploading) a file. Calls onPick with the chosen value. */
export function MediaPicker({
  open,
  kind,
  onClose,
  onPick,
}: {
  open: boolean;
  kind: MediaKind;
  onClose: () => void;
  onPick: (value: MediaValue) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<"library" | "builtin">("library");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [loading, startLoading] = useTransition();
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const load = useCallback(
    (query: string) =>
      startLoading(async () => {
        try {
          const r = await listMedia({ q: query, type: typeFilter[kind], limit: 60 });
          setItems(r.items);
          setTotal(r.total);
          setError("");
        } catch (e) {
          setError(e instanceof Error ? e.message : "Could not load the media library.");
        }
      }),
    [kind],
  );

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => load(q), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [open, q, load]);

  async function onUpload(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const item = await uploadFile(file);
      onPick(toMediaValue(item));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label="Choose a file"
      className="m-auto h-[min(44rem,calc(100dvh-2rem))] w-[min(60rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-stone-200 p-0 shadow-2xl backdrop:bg-stone-950/50"
    >
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3 sm:p-4">
          <h2 className="mr-auto text-base font-semibold text-stone-900">Choose {{ image: "an image", video: "a video", file: "a file" }[kind]}</h2>
          <label className={cn(buttonClass("brand", "sm"), "cursor-pointer")}>
            {uploading ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Upload aria-hidden="true" />}
            {uploading ? "Uploading…" : "Upload new"}
            <input type="file" accept={accept[kind]} className="sr-only" disabled={uploading} onChange={(e) => onUpload(e.target.files)} />
          </label>
          <button type="button" onClick={onClose} className={buttonClass("ghost", "sm")} aria-label="Close">
            <X aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 px-3 py-2 sm:px-4">
          <div role="tablist" className="flex gap-1">
            {(["library", ...(kind === "image" ? ["builtin"] : [])] as const).map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => setTab(t as "library" | "builtin")}
                className={cn("rounded-md px-2.5 py-1 text-sm", tab === t ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100")}
              >
                {t === "library" ? `Media library${total ? ` (${total})` : ""}` : "Built-in photos"}
              </button>
            ))}
          </div>
          {tab === "library" && (
            <label className="relative ml-auto w-full sm:w-64">
              <span className="sr-only">Search files</span>
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-stone-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, name or alt text"
                className="h-8 w-full rounded-lg border border-stone-300 pr-3 pl-8 text-sm focus:border-stone-500 focus:outline-none"
              />
            </label>
          )}
        </div>

        {error && <p className="mx-4 mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === "builtin" ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {builtInImages.map((img) => (
                <li key={img.src}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick({ src: img.src, alt: img.alt, width: img.width, height: img.height, ...(img.blurDataURL ? { blurDataURL: img.blurDataURL } : {}) });
                      onClose();
                    }}
                    className="group block w-full overflow-hidden rounded-lg border border-stone-200 text-left focus-visible:outline-2 focus-visible:outline-green-700"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.src} alt="" className="aspect-[4/3] w-full object-cover transition group-hover:opacity-90" loading="lazy" />
                    <span className="block truncate px-2 py-1.5 text-xs text-stone-600">{img.src.split("/").pop()}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : loading && !items.length ? (
            <p className="flex items-center gap-2 text-sm text-stone-500">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Loading…
            </p>
          ) : items.length ? (
            <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5", loading && "opacity-60")}>
              {items.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(toMediaValue(m));
                      onClose();
                    }}
                    className="group block w-full overflow-hidden rounded-lg border border-stone-200 text-left focus-visible:outline-2 focus-visible:outline-green-700"
                  >
                    <MediaThumb item={m} />
                    <span className="block truncate px-2 pt-1.5 text-xs font-medium text-stone-800">{m.title}</span>
                    <span className="block truncate px-2 pb-1.5 text-[0.7rem] text-stone-500">
                      {m.width && m.height ? `${m.width}×${m.height} · ` : ""}
                      {formatBytes(m.size)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid place-items-center py-16 text-center text-sm text-stone-500">
              <ImageIcon aria-hidden="true" className="mb-2 size-8 text-stone-300" />
              {q ? "No files match your search." : "No files uploaded yet. Use “Upload new” to add one."}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function MediaThumb({ item, className }: { item: Pick<MediaItem, "url" | "mime" | "alt" | "title">; className?: string }) {
  if (item.mime.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.url} alt="" loading="lazy" className={cn("aspect-[4/3] w-full bg-stone-100 object-cover", className)} />;
  }
  const Icon = item.mime.startsWith("video/") ? Video : FileText;
  return (
    <span className={cn("grid aspect-[4/3] w-full place-items-center bg-stone-100 text-stone-400", className)}>
      <Icon aria-hidden="true" className="size-8" />
    </span>
  );
}
