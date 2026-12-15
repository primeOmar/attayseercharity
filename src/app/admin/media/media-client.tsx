"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2, RefreshCw, UploadCloud } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";
import { formatBytes, uploadFile } from "@/components/admin/upload";
import { cn } from "@/lib/utils";

const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif,image/svg+xml,video/mp4,video/webm,application/pdf";

/** Drag-and-drop / multi-file uploader. Each file goes straight to storage. */
export function MediaUploader({ folders, currentFolder }: { folders: string[]; currentFolder: string }) {
  const router = useRouter();
  const [folder, setFolder] = useState(currentFolder);
  const [queue, setQueue] = useState<{ name: string; size: number; state: "waiting" | "uploading" | "done" | "error"; error?: string }[]>([]);
  const [hover, setHover] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const busy = queue.some((q) => q.state === "uploading" || q.state === "waiting");

  async function start(files: File[]) {
    if (!files.length) return;
    const base = queue.length;
    setQueue((q) => [...q, ...files.map((f) => ({ name: f.name, size: f.size, state: "waiting" as const }))]);
    for (const [i, file] of files.entries()) {
      const idx = base + i;
      setQueue((q) => q.map((x, j) => (j === idx ? { ...x, state: "uploading" } : x)));
      try {
        await uploadFile(file, { folder });
        setQueue((q) => q.map((x, j) => (j === idx ? { ...x, state: "done" } : x)));
      } catch (e) {
        setQueue((q) => q.map((x, j) => (j === idx ? { ...x, state: "error", error: e instanceof Error ? e.message : "Upload failed" } : x)));
      }
    }
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setHover(true);
        }}
        onDragLeave={() => setHover(false)}
        onDrop={(e) => {
          e.preventDefault();
          setHover(false);
          start([...e.dataTransfer.files]);
        }}
        className={cn(
          "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
          hover ? "border-green-700 bg-green-50" : "border-stone-300 bg-white",
        )}
      >
        <UploadCloud aria-hidden="true" className="size-8 text-stone-400" />
        <p className="text-sm text-stone-600">
          Drag files here, or{" "}
          <button type="button" onClick={() => input.current?.click()} className="font-medium text-green-800 underline">
            choose files
          </button>
          . JPG, PNG, WebP, AVIF, GIF, SVG, MP4, WebM or PDF up to 50 MB.
        </p>
        <label className="flex items-center gap-2 text-sm text-stone-700">
          Folder
          <input
            list="media-folders"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="e.g. campaigns"
            className="h-8 w-44 rounded-lg border border-stone-300 px-2.5 text-sm"
          />
          <datalist id="media-folders">
            {folders.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </label>
        <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" onChange={(e) => start([...(e.target.files ?? [])])} />
      </div>
      {queue.length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white text-sm" aria-live="polite">
          {queue.map((q, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-2">
              {q.state === "uploading" || q.state === "waiting" ? (
                <Loader2 aria-hidden="true" className={cn("size-4 shrink-0", q.state === "uploading" && "animate-spin", "text-stone-400")} />
              ) : q.state === "done" ? (
                <Check aria-hidden="true" className="size-4 shrink-0 text-green-700" />
              ) : (
                <span aria-hidden="true" className="size-4 shrink-0 text-center font-bold text-red-600">!</span>
              )}
              <span className="min-w-0 flex-1 truncate text-stone-800">{q.name}</span>
              <span className={cn("shrink-0 text-xs", q.state === "error" ? "text-red-700" : "text-stone-500")}>
                {q.state === "error" ? q.error : q.state === "done" ? "Uploaded" : q.state === "uploading" ? "Uploading…" : formatBytes(q.size)}
              </span>
            </li>
          ))}
          {!busy && (
            <li className="px-4 py-2">
              <button type="button" onClick={() => setQueue([])} className="text-xs text-stone-500 underline">
                Clear list
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

export function ReplaceFile({ id, mime }: { id: string; mime: string }) {
  const router = useRouter();
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const accept = mime.startsWith("image/") ? "image/*" : mime.startsWith("video/") ? "video/mp4,video/webm" : "application/pdf";
  return (
    <div>
      <label className={cn(buttonClass("secondary", "sm"), "cursor-pointer")}>
        {state.busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : <RefreshCw aria-hidden="true" />}
        {state.busy ? "Replacing…" : "Replace file"}
        <input
          type="file"
          accept={accept}
          className="sr-only"
          disabled={state.busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setState({ busy: true });
            try {
              await uploadFile(file, { replaceId: id });
              setState({ busy: false });
              router.refresh();
            } catch (err) {
              setState({ busy: false, error: err instanceof Error ? err.message : "Replace failed" });
            }
          }}
        />
      </label>
      {state.error && <p className="mt-1 text-xs text-red-700">{state.error}</p>}
      <p className="mt-1 text-xs text-stone-500">Keeps the same address, so every page using it updates.</p>
    </div>
  );
}

export function CopyButton({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={buttonClass("secondary", "sm")}
    >
      {done ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {done ? "Copied" : label}
    </button>
  );
}
