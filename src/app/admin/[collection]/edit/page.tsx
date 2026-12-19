import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download, ExternalLink, Languages } from "lucide-react";
import { entryTranslationKey } from "@/lib/content/translate";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { COLLECTION_KEYS, COLLECTIONS, isCollectionKey, SEO_FIELDS, type CollectionDef } from "@/lib/content/collections";
import { emptyDoc, withDefaults, type Doc } from "@/lib/content/fields";
import { formatDateTime } from "@/lib/dates";
import { AdminPageHeader, LinkButton, Notice, Panel, StatusBadge, Table, Td, Th } from "@/components/admin/ui";
import { EntryEditor, type EntryDraft } from "../entry-editor";
import { setRegistrationStatus } from "../registrations";

export function generateStaticParams() {
  return COLLECTION_KEYS.map((collection) => ({ collection }));
}

export const metadata: Metadata = { title: "Edit content" };

export default async function EditEntry({ params, searchParams }: PageProps<"/admin/[collection]/edit">) {
  const { collection } = await params;
  if (!isCollectionKey(collection)) notFound();
  const d = COLLECTIONS[collection] as CollectionDef;
  const staff = await requireStaff(d.permission, `/admin/${collection}`);
  const id = String((await searchParams).id ?? "") || null;
  const crumbs = [{ href: `/admin/${collection}`, label: d.label }];

  if (!supabaseConfigured()) {
    return (
      <>
        <AdminPageHeader title={`New ${d.singular.toLowerCase()}`} breadcrumb={crumbs} />
        <Notice title="Database not connected">Connect Supabase and run migration 0002 to add and edit {d.label.toLowerCase()}.</Notice>
      </>
    );
  }

  const db = createSupabaseAdmin();
  let initial: EntryDraft = { title: "", slug: "", status: "draft", publish_at: null, featured: false, data: emptyDoc(d.fields), seo: {} };
  type Meta = { updated_at: string; published_at: string | null; slug: string; status: string };
  let meta: Meta | null = null;
  if (id) {
    const { data } = await db.from("entries").select("*").eq("id", id).eq("collection", collection).maybeSingle();
    if (!data) notFound();
    meta = data as Meta;
    initial = {
      title: data.title as string,
      slug: data.slug as string,
      status: data.status as EntryDraft["status"],
      publish_at: data.publish_at as string | null,
      featured: Boolean(data.featured),
      data: withDefaults(data.data as Doc, emptyDoc(d.fields)),
      seo: (data.seo as Doc) ?? {},
    };
  }

  const publicPrefix = d.publicPath ? d.publicPath("") : null;
  const canPublish = d.permission !== "content.edit" || can(staff.role, "content.publish");

  return (
    <>
      <AdminPageHeader
        title={id ? initial.title : `New ${d.singular.toLowerCase()}`}
        description={meta ? `Last updated ${formatDateTime(meta.updated_at)}${meta.published_at ? ` · first published ${formatDateTime(meta.published_at)}` : ""}` : d.description}
        breadcrumb={crumbs}
        actions={
          id ? (
            <>
              {collection !== "email_templates" && <LinkButton href={`/admin/website/translate?key=${encodeURIComponent(entryTranslationKey(collection, id, "ar"))}`}>
                <Languages aria-hidden="true" /> Arabic version
              </LinkButton>}
              {meta?.status === "published" && d.publicPath && (
                <LinkButton href={d.publicPath(meta.slug)} external>
                  <ExternalLink aria-hidden="true" /> View on site
                </LinkButton>
              )}
            </>
          ) : undefined
        }
      />
      <EntryEditor
        key={meta?.updated_at ?? "new"}
        collection={collection}
        id={id}
        initial={initial}
        fields={d.fields}
        seoFields={d.seo ? SEO_FIELDS : null}
        singular={d.singular}
        featuredLabel={d.featuredLabel}
        publicPrefix={publicPrefix}
        canPublish={canPublish}
      />
      {collection === "events" && id && <Registrations eventId={id} capacity={Number((initial.data as Doc).capacity) || null} />}
    </>
  );
}

async function Registrations({ eventId, capacity }: { eventId: string; capacity: number | null }) {
  const { data } = await createSupabaseAdmin().from("event_registrations").select("*").eq("event_id", eventId).order("created_at", { ascending: false }).limit(1000);
  const rows = data ?? [];
  const people = rows.filter((r) => r.status !== "cancelled").reduce((n, r) => n + (r.guests as number), 0);
  return (
    <Panel
      className="mt-2"
      title={`Registrations (${rows.filter((r) => r.status !== "cancelled").length})`}
      description={`${people} ${people === 1 ? "person" : "people"} including guests${capacity ? ` · limit ${capacity}` : ""}`}
      actions={
        rows.length ? (
          <LinkButton size="sm" href={`/api/admin/export?type=registrations&event=${eventId}`} external>
            <Download aria-hidden="true" /> Export CSV
          </LinkButton>
        ) : undefined
      }
      padded={false}
    >
      {rows.length ? (
        <div className="px-4 sm:px-5">
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Phone</Th>
                <Th>Guests</Th>
                <Th>Registered</Th>
                <Th>Status</Th>
                <Th className="text-right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="font-medium text-stone-900">{r.full_name}</Td>
                  <Td>
                    <a href={`mailto:${r.email}`} className="hover:underline">
                      {r.email}
                    </a>
                  </Td>
                  <Td>{r.phone || "—"}</Td>
                  <Td className="tabular-nums">{r.guests}</Td>
                  <Td className="whitespace-nowrap text-stone-500">{formatDateTime(r.created_at)}</Td>
                  <Td>
                    <StatusBadge status={r.status} />
                  </Td>
                  <Td className="text-right">
                    <form action={setRegistrationStatus} className="inline-flex gap-1">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="event" value={eventId} />
                      {r.status !== "attended" && (
                        <button name="status" value="attended" className="rounded px-2 py-1 text-xs text-green-800 hover:bg-green-50">
                          Mark attended
                        </button>
                      )}
                      {r.status !== "cancelled" ? (
                        <button name="status" value="cancelled" className="rounded px-2 py-1 text-xs text-red-700 hover:bg-red-50">
                          Cancel
                        </button>
                      ) : (
                        <button name="status" value="registered" className="rounded px-2 py-1 text-xs text-stone-700 hover:bg-stone-100">
                          Restore
                        </button>
                      )}
                    </form>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : (
        <p className="p-5 text-sm text-stone-500">No registrations yet.</p>
      )}
    </Panel>
  );
}
