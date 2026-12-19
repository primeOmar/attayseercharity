import { notFound } from "next/navigation";
import { ExternalLink, Languages } from "lucide-react";
import { translationFields, translationKey } from "@/lib/content/translate";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { editorValue, hasUnpublished, loadContentRow } from "@/lib/admin/content";
import { contentDef } from "@/lib/content/registry";
import { supabaseConfigured } from "@/lib/supabase/env";
import { AdminPageHeader, LinkButton, Notice } from "./ui";
import { ContentEditor } from "./content-editor";
import { HomeEditor } from "./home-builder";
import type { Doc } from "@/lib/content/fields";

/** Server wrapper: permission check, current state, then the client editor. */
export async function ContentEditorPage({
  contentKey,
  back,
  intro,
}: {
  contentKey: string;
  back?: { href: string; label: string };
  intro?: React.ReactNode;
}) {
  const def = contentDef(contentKey);
  if (!def) notFound();
  const staff = await requireStaff(def.permission);

  if (!supabaseConfigured()) {
    return (
      <>
        <AdminPageHeader title={def.label} description={def.description} breadcrumb={back ? [back] : undefined} />
        <Notice tone="gold" title="Database not connected">
          Editing needs the Supabase environment variables and migration 0002. Until then the site shows its original content.
        </Notice>
      </>
    );
  }

  let row;
  try {
    row = await loadContentRow(contentKey);
  } catch (e) {
    return (
      <>
        <AdminPageHeader title={def.label} description={def.description} breadcrumb={back ? [back] : undefined} />
        <Notice tone="red" title="Couldn’t load this content">
          {e instanceof Error ? e.message : "Unknown error"}. If the table is missing, run supabase/migrations/0002_admin_platform.sql.
        </Notice>
      </>
    );
  }

  const status = {
    live: Boolean(row?.published),
    unpublished: hasUnpublished(row),
    scheduledAt: row?.scheduled_at ?? null,
    publishedAt: row?.published_at ?? null,
    publishedBy: row?.publishedBy ?? null,
    updatedAt: row?.updated_at ?? null,
    updatedBy: row?.updatedBy ?? null,
  };
  const ownsPublishing = ["payments", "automations", "seo", "settings"].includes(def.key);
  const translatable = def.key === "home" || translationFields(def.fields).length > 0;
  const arabicHref = `/admin/website/translate?key=${encodeURIComponent(translationKey(def.key, "ar"))}`;
  return (
    <>
      <AdminPageHeader
        title={def.label}
        description={def.description}
        breadcrumb={back ? [back] : undefined}
        actions={
          def.previewPath || translatable ? (
            <>
              {translatable && (
                <LinkButton href={arabicHref}>
                  <Languages aria-hidden="true" /> Arabic version
                </LinkButton>
              )}
              {def.previewPath && (
                <LinkButton href={def.previewPath} external>
                  <ExternalLink aria-hidden="true" /> View live page
                </LinkButton>
              )}
            </>
          ) : undefined
        }
      />
      {intro}
      {def.key === "home" ? (
        <HomeEditor key={row?.updated_at ?? "new"} initial={editorValue(def, row) as Doc} canPublish={can(staff.role, "content.publish")} status={status} />
      ) : (
      <ContentEditor
        key={row?.updated_at ?? "new"}
        contentKey={contentKey}
        initial={editorValue(def, row) as Doc}
        fields={def.fields}
        critical={def.critical}
        previewPath={def.previewPath || undefined}
        canPublish={ownsPublishing || can(staff.role, "content.publish")}
        status={status}
      />
      )}
    </>
  );
}
