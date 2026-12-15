import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp, Download, ExternalLink, Plus } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { COLLECTION_KEYS, COLLECTIONS, isCollectionKey, type CollectionDef } from "@/lib/content/collections";
import { formatDateTime } from "@/lib/dates";
import {
  AdminPageHeader,
  Badge,
  EmptyState,
  LinkButton,
  Notice,
  Pagination,
  Panel,
  StatusBadge,
  Table,
  Td,
  Th,
  buttonClass,
  filterInput,
  flatParams,
  pageNumber,
} from "@/components/admin/ui";
import { ConfirmAction, FilterBar, SubmitButton } from "@/components/admin/controls";
import { cn } from "@/lib/utils";
import { deleteEntry, duplicateEntry, importSeed, moveEntry, setEntryStatus } from "./actions";

export function generateStaticParams() {
  return COLLECTION_KEYS.map((collection) => ({ collection }));
}

export const metadata: Metadata = { title: "Content" };

const PAGE = 25;
const SORTS = { updated: "updated_at", title: "title", published: "published_at", order: "sort_order" } as const;

const cell = (v: unknown) => {
  if (v == null || v === "") return "—";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "boolean") return v ? "Yes" : "No";
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return formatDateTime(s);
  return s.length > 90 ? `${s.slice(0, 90)}…` : s;
};

export default async function CollectionList({ params, searchParams }: PageProps<"/admin/[collection]">) {
  const { collection } = await params;
  if (!isCollectionKey(collection)) notFound();
  const d = COLLECTIONS[collection] as CollectionDef;
  await requireStaff(d.permission, `/admin/${collection}`);
  const sp = flatParams(await searchParams);

  const header = (
    <AdminPageHeader
      title={d.label}
      description={d.description}
      actions={
        <>
          {d.listPath && (
            <LinkButton href={d.listPath} external>
              <ExternalLink aria-hidden="true" /> View on site
            </LinkButton>
          )}
          <LinkButton href={`/api/admin/export?type=entries&collection=${collection}`} external>
            <Download aria-hidden="true" /> Export CSV
          </LinkButton>
          <LinkButton href={`/admin/${collection}/edit`} variant="primary">
            <Plus aria-hidden="true" /> New {d.singular.toLowerCase()}
          </LinkButton>
        </>
      }
    />
  );

  if (!supabaseConfigured()) {
    return (
      <>
        {header}
        <Notice title="Database not connected">The website shows its original content until Supabase is connected and migration 0002 has run.</Notice>
      </>
    );
  }

  const page = pageNumber(sp.page);
  const q = (sp.q ?? "").trim();
  const status = sp.status ?? "";
  const sortKey = (sp.sort && sp.sort in SORTS ? sp.sort : d.manualOrder ? "order" : "updated") as keyof typeof SORTS;
  const dir = sp.dir === "asc" || (sortKey === "order" && sp.dir !== "desc") || (sortKey === "title" && sp.dir !== "desc") ? "asc" : "desc";

  const db = createSupabaseAdmin();
  let query = db
    .from("entries")
    .select("id, slug, title, status, data, featured, sort_order, publish_at, published_at, updated_at", { count: "exact" })
    .eq("collection", collection)
    .order(SORTS[sortKey], { ascending: dir === "asc", nullsFirst: false })
    .order("created_at", { ascending: true })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status) query = query.eq("status", status);
  else query = query.neq("status", "archived");
  if (q) query = query.or(`title.ilike.%${q.replace(/[%,()]/g, " ")}%,slug.ilike.%${q.replace(/[%,()]/g, " ")}%`);
  const { data, count, error } = await query;

  if (error) {
    return (
      <>
        {header}
        <Notice tone="red" title="Couldn’t load">
          {error.message}. If the table is missing, run supabase/migrations/0002_admin_platform.sql.
        </Notice>
      </>
    );
  }

  const { count: totalAll } = await db.from("entries").select("id", { count: "exact", head: true }).eq("collection", collection);
  const rows = data ?? [];
  const listParams = { q, status, sort: sp.sort, dir: sp.dir };
  const canReorder = d.manualOrder && sortKey === "order" && !q && !status;

  let registrations = new Map<string, number>();
  if (collection === "events" && rows.length) {
    const { data: regs } = await db.from("event_registrations").select("event_id").in("event_id", rows.map((r) => r.id)).neq("status", "cancelled");
    registrations = (regs ?? []).reduce((m, r) => m.set(r.event_id as string, (m.get(r.event_id as string) ?? 0) + 1), new Map<string, number>());
  }

  return (
    <>
      {header}

      {!totalAll && d.seed && (
        <div className="mb-6">
          <Notice tone="blue" title="The website is showing its original content">
            <p>
              Nothing has been added here yet, so the public pages still show the items written into the website. Import them to edit them here — the site will look
              exactly the same.
            </p>
            <form action={importSeed} className="mt-3">
              <input type="hidden" name="collection" value={collection} />
              <SubmitButton size="sm">Import existing {d.label.toLowerCase()}</SubmitButton>
            </form>
          </Notice>
        </div>
      )}

      <Panel
        padded={false}
        title={`${(count ?? 0).toLocaleString()} ${status ? status : "active"} item${count === 1 ? "" : "s"}`}
        actions={
          <FilterBar>
            <label>
              <span className="sr-only">Search</span>
              <input name="q" defaultValue={q} placeholder="Search title…" className={cn(filterInput, "w-48")} />
            </label>
            <label>
              <span className="sr-only">Status</span>
              <select name="status" defaultValue={status} className={filterInput}>
                <option value="">All except archived</option>
                <option value="published">Published</option>
                <option value="draft">Drafts</option>
                <option value="scheduled">Scheduled</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
          </FilterBar>
        }
      >
        {rows.length ? (
          <div className="px-4 sm:px-5">
            <Table>
              <thead>
                <tr>
                  {canReorder && <Th className="w-20">Order</Th>}
                  <Th sort="title" current={sortKey} dir={dir} params={listParams}>
                    Title
                  </Th>
                  {d.columns.map((c) => (
                    <Th key={c.field}>{c.label}</Th>
                  ))}
                  {collection === "events" && <Th>Registered</Th>}
                  <Th>Status</Th>
                  <Th sort="updated" current={sortKey} dir={dir} params={listParams}>
                    Updated
                  </Th>
                  <Th className="text-right">
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const dataObj = (r.data ?? {}) as Record<string, unknown>;
                  return (
                    <tr key={r.id} className="hover:bg-stone-50">
                      {canReorder && (
                        <Td>
                          <div className="flex">
                            <form action={moveEntry}>
                              <input type="hidden" name="collection" value={collection} />
                              <input type="hidden" name="id" value={r.id} />
                              <input type="hidden" name="dir" value="up" />
                              <button disabled={i === 0 && page === 1} aria-label={`Move ${r.title} up`} className="grid size-7 place-items-center rounded text-stone-500 hover:bg-stone-100 disabled:opacity-30">
                                <ArrowUp aria-hidden="true" className="size-4" />
                              </button>
                            </form>
                            <form action={moveEntry}>
                              <input type="hidden" name="collection" value={collection} />
                              <input type="hidden" name="id" value={r.id} />
                              <input type="hidden" name="dir" value="down" />
                              <button disabled={(page - 1) * PAGE + i === (count ?? 0) - 1} aria-label={`Move ${r.title} down`} className="grid size-7 place-items-center rounded text-stone-500 hover:bg-stone-100 disabled:opacity-30">
                                <ArrowDown aria-hidden="true" className="size-4" />
                              </button>
                            </form>
                          </div>
                        </Td>
                      )}
                      <Td className="max-w-[22rem]">
                        <Link href={`/admin/${collection}/edit?id=${r.id}`} className="font-medium text-stone-900 hover:underline">
                          {r.title}
                        </Link>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                          {d.publicPath ? d.publicPath(r.slug) : r.slug}
                          {r.featured && d.featuredLabel && <Badge tone="gold">Featured</Badge>}
                        </span>
                      </Td>
                      {d.columns.map((c) => (
                        <Td key={c.field} className="max-w-[18rem] text-stone-600">
                          {cell(dataObj[c.field])}
                        </Td>
                      ))}
                      {collection === "events" && (
                        <Td className="tabular-nums">
                          {registrations.get(r.id) ?? 0}
                          {dataObj.capacity ? ` / ${dataObj.capacity}` : ""}
                        </Td>
                      )}
                      <Td>
                        <StatusBadge status={r.status} />
                        {r.status === "scheduled" && r.publish_at && <span className="mt-0.5 block text-xs text-stone-500">{formatDateTime(r.publish_at)}</span>}
                      </Td>
                      <Td className="whitespace-nowrap text-stone-500">{formatDateTime(r.updated_at)}</Td>
                      <Td className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <LinkButton size="sm" href={`/admin/${collection}/edit?id=${r.id}`}>
                            Edit
                          </LinkButton>
                          {d.publicPath && r.status === "published" && (
                            <a href={d.publicPath(r.slug)} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")} aria-label={`View ${r.title} on the site`}>
                              <ExternalLink aria-hidden="true" />
                            </a>
                          )}
                          <RowMenu collection={collection} id={r.id} title={r.title} status={r.status} />
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <div className="pb-4">
              <Pagination page={page} pageSize={PAGE} total={count ?? 0} params={listParams} />
            </div>
          </div>
        ) : (
          <EmptyState
            title={q || status ? "Nothing matches" : `No ${d.label.toLowerCase()} yet`}
            body={q || status ? "Try a different search or status." : undefined}
            action={
              <LinkButton href={`/admin/${collection}/edit`} variant="primary">
                <Plus aria-hidden="true" /> New {d.singular.toLowerCase()}
              </LinkButton>
            }
          />
        )}
      </Panel>
    </>
  );
}

function RowMenu({ collection, id, title, status }: { collection: string; id: string; title: string; status: string }) {
  const hidden = { collection, id };
  return (
    <details className="relative">
      <summary className={cn(buttonClass("ghost", "sm"), "list-none [&::-webkit-details-marker]:hidden")} aria-label={`More actions for ${title}`}>
        •••
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-48 space-y-0.5 rounded-lg border border-stone-200 bg-white p-1 text-left shadow-lg">
        {status !== "published" && (
          <MenuForm action={setEntryStatus} fields={{ ...hidden, status: "published" }}>
            Publish now
          </MenuForm>
        )}
        {status === "published" && (
          <MenuForm action={setEntryStatus} fields={{ ...hidden, status: "draft" }}>
            Unpublish (to draft)
          </MenuForm>
        )}
        {status !== "archived" ? (
          <MenuForm action={setEntryStatus} fields={{ ...hidden, status: "archived" }}>
            Archive
          </MenuForm>
        ) : (
          <MenuForm action={setEntryStatus} fields={{ ...hidden, status: "draft" }}>
            Restore as draft
          </MenuForm>
        )}
        <MenuForm action={duplicateEntry} fields={hidden}>
          Duplicate
        </MenuForm>
        <div className="border-t border-stone-100 pt-1">
          <ConfirmAction
            action={deleteEntry}
            fields={hidden}
            label="Delete…"
            variant="ghost"
            size="sm"
            title={`Delete “${title}”?`}
            body="It is removed permanently. Archive it instead if you may need it again."
            confirmLabel="Delete"
          />
        </div>
      </div>
    </details>
  );
}

function MenuForm({ action, fields, children }: { action: (fd: FormData) => Promise<void>; fields: Record<string, string>; children: React.ReactNode }) {
  return (
    <form action={action}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button className="w-full rounded-md px-2.5 py-1.5 text-left text-sm text-stone-700 hover:bg-stone-100">{children}</button>
    </form>
  );
}
