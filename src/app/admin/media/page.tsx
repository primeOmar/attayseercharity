import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, X } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { formatBytes, mediaUrl } from "@/lib/media";
import { formatDateTime } from "@/lib/dates";
import { AdminPageHeader, DetailList, EmptyState, Notice, Pagination, Panel, filterInput, flatParams, pageNumber } from "@/components/admin/ui";
import { ConfirmAction, FilterBar, SubmitButton } from "@/components/admin/controls";
import { MediaThumb } from "@/components/admin/media-picker";
import { deleteMedia, listFolders, listMedia, mediaUsage, updateMedia, type MediaItem } from "./actions";
import { CopyButton, MediaUploader, ReplaceFile } from "./media-client";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Media library" };

const PAGE = 48;

export default async function MediaLibrary({ searchParams }: PageProps<"/admin/media">) {
  await requireStaff("media.manage", "/admin/media");
  const sp = flatParams(await searchParams);

  if (!supabaseConfigured()) {
    return (
      <>
        <AdminPageHeader title="Media library" />
        <Notice title="Database not connected">Uploading needs Supabase (storage bucket “media” is created by migration 0002).</Notice>
      </>
    );
  }

  const page = pageNumber(sp.page);
  const q = (sp.q ?? "").trim();
  const type = sp.type ?? "";
  const folder = sp.folder ?? "";
  let list: { items: MediaItem[]; total: number };
  let folders: string[] = [];
  try {
    [list, folders] = await Promise.all([listMedia({ q, type, folder, limit: PAGE, offset: (page - 1) * PAGE }), listFolders()]);
  } catch (e) {
    return (
      <>
        <AdminPageHeader title="Media library" />
        <Notice tone="red" title="Couldn’t load the library">
          {e instanceof Error ? e.message : "Unknown error"}. Run supabase/migrations/0002_admin_platform.sql if the table is missing.
        </Notice>
      </>
    );
  }

  let selected: MediaItem | null = null;
  if (sp.file) {
    const { data } = await createSupabaseAdmin().from("media").select("*").eq("id", sp.file).maybeSingle();
    if (data) selected = { ...(data as Omit<MediaItem, "url">), url: mediaUrl(data.path as string, data.version as number) };
  }
  const usage = selected ? await mediaUsage(selected.path) : [];
  const keep = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ q, type, folder, page: page > 1 ? String(page) : undefined, ...extra }).filter(([, v]) => v) as [string, string][]);
    return `?${p}`;
  };

  return (
    <>
      <AdminPageHeader title="Media library" description="Photos, videos and documents used across the website. Uploads go straight to secure storage." />

      <div className="mb-6">
        <MediaUploader folders={folders} currentFolder={folder} />
      </div>

      <div className={cn("grid gap-6", selected && "xl:grid-cols-[1fr_24rem]")}>
        <Panel
          title={`${list.total.toLocaleString()} file${list.total === 1 ? "" : "s"}`}
          actions={
            <FilterBar>
              <label>
                <span className="sr-only">Search</span>
                <input name="q" defaultValue={q} placeholder="Search…" className={cn(filterInput, "w-44")} />
              </label>
              <label>
                <span className="sr-only">Type</span>
                <select name="type" defaultValue={type} className={filterInput}>
                  <option value="">All types</option>
                  <option value="image">Images</option>
                  <option value="video">Videos</option>
                  <option value="document">PDF documents</option>
                </select>
              </label>
              {folders.length > 0 && (
                <label>
                  <span className="sr-only">Folder</span>
                  <select name="folder" defaultValue={folder} className={filterInput}>
                    <option value="">All folders</option>
                    {folders.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </FilterBar>
          }
        >
          {list.items.length ? (
            <>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
                {list.items.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={keep({ file: m.id })}
                      scroll={false}
                      className={cn(
                        "block overflow-hidden rounded-lg border bg-white transition-colors hover:border-stone-400",
                        selected?.id === m.id ? "border-green-700 ring-2 ring-green-700/30" : "border-stone-200",
                      )}
                    >
                      <MediaThumb item={m} />
                      <span className="block truncate px-2 pt-1.5 text-xs font-medium text-stone-800">{m.title}</span>
                      <span className="flex justify-between gap-2 px-2 pb-1.5 text-[0.7rem] text-stone-500">
                        <span className="truncate">{m.folder || "—"}</span>
                        <span className="shrink-0">{formatBytes(m.size)}</span>
                      </span>
                      {!m.alt && m.mime.startsWith("image/") && <span className="block bg-amber-50 px-2 py-0.5 text-[0.7rem] text-amber-800">Missing alt text</span>}
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination page={page} pageSize={PAGE} total={list.total} params={{ q, type, folder }} />
            </>
          ) : (
            <EmptyState title={q || type || folder ? "No files match" : "No files yet"} body={q || type || folder ? "Try other filters." : "Upload your first photo above."} />
          )}
        </Panel>

        {selected && (
          <Panel
            title="File details"
            className="self-start xl:sticky xl:top-20"
            actions={
              <Link href={keep({ file: undefined })} scroll={false} aria-label="Close details" className="text-stone-400 hover:text-stone-800">
                <X aria-hidden="true" className="size-5" />
              </Link>
            }
          >
            <div className="space-y-4">
              {selected.mime.startsWith("video/") ? (
                <video src={selected.url} controls className="w-full rounded-lg bg-black" />
              ) : (
                <MediaThumb item={selected} className="rounded-lg object-contain" />
              )}
              <div className="flex flex-wrap gap-2">
                <CopyButton text={selected.url} />
                <a href={selected.url} target="_blank" rel="noopener" className="inline-flex h-8 items-center gap-1 px-2 text-sm text-stone-600 hover:text-stone-900">
                  Open <ExternalLink aria-hidden="true" className="size-3.5" />
                </a>
              </div>
              <DetailList
                items={[
                  { label: "File name", value: selected.file_name },
                  { label: "Type", value: selected.mime },
                  { label: "Size", value: `${formatBytes(selected.size)}${selected.width ? ` · ${selected.width}×${selected.height}px` : ""}` },
                  { label: "Uploaded", value: formatDateTime(selected.created_at) },
                  { label: "Version", value: selected.version },
                ]}
              />
              <form action={updateMedia} className="space-y-3">
                <input type="hidden" name="id" value={selected.id} />
                <label className="block text-sm font-medium text-stone-800">
                  Title
                  <input name="title" defaultValue={selected.title} maxLength={120} className={cn(filterInput, "mt-1 w-full")} />
                </label>
                {selected.mime.startsWith("image/") && (
                  <label className="block text-sm font-medium text-stone-800">
                    Alt text
                    <textarea name="alt" defaultValue={selected.alt} maxLength={300} rows={2} className={cn(filterInput, "mt-1 h-auto w-full py-2")} />
                    <span className="text-xs font-normal text-stone-500">Describe what’s in the photo for people using screen readers.</span>
                  </label>
                )}
                <label className="block text-sm font-medium text-stone-800">
                  Caption
                  <textarea name="caption" defaultValue={selected.caption} maxLength={500} rows={2} className={cn(filterInput, "mt-1 h-auto w-full py-2")} />
                </label>
                <label className="block text-sm font-medium text-stone-800">
                  Folder
                  <input name="folder" defaultValue={selected.folder} list="media-folders-edit" className={cn(filterInput, "mt-1 w-full")} />
                  <datalist id="media-folders-edit">
                    {folders.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </label>
                <SubmitButton size="sm">Save details</SubmitButton>
              </form>
              <p className="text-xs text-stone-500">
                Alt text set here applies when the file is newly chosen in an editor; pages already using it keep their own alt text.
              </p>
              <div className="border-t border-stone-100 pt-4">
                <ReplaceFile id={selected.id} mime={selected.mime} />
              </div>
              <div className="border-t border-stone-100 pt-4">
                <h3 className="text-sm font-semibold text-stone-900">Used in</h3>
                {usage.length ? (
                  <ul className="mt-2 space-y-1 text-sm">
                    {usage.map((u) => (
                      <li key={u.label + u.href}>
                        <Link href={u.href} className="text-green-800 hover:underline">
                          {u.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm text-stone-500">Not referenced by any page, campaign or setting.</p>
                )}
              </div>
              <div className="border-t border-stone-100 pt-4">
                <ConfirmAction
                  action={deleteMedia}
                  fields={{ id: selected.id, force: usage.length ? "1" : "0" }}
                  label="Delete file"
                  size="sm"
                  title="Delete this file?"
                  body={
                    usage.length
                      ? `It is still used in ${usage.length} place(s); those will show a broken image until you choose another. This can’t be undone.`
                      : "The file is removed from storage. This can’t be undone."
                  }
                  confirmLabel="Delete permanently"
                  requireText={usage.length ? "DELETE" : undefined}
                />
              </div>
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
