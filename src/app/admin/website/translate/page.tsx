import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { hasUnpublished, loadContentRow } from "@/lib/admin/content";
import { supabaseConfigured } from "@/lib/supabase/env";
import { withDefaults, type Doc } from "@/lib/content/fields";
import { translationDef } from "@/lib/content/translation-defs";
import { AdminPageHeader, LinkButton, Notice } from "@/components/admin/ui";
import { ContentEditor } from "@/components/admin/content-editor";

export const metadata: Metadata = { title: "Arabic version" };

/**
 * Arabic wording of any translatable content (?key=about@ar, home@ar,
 * page:donate@ar, entry:<collection>:<id>@ar, campaign:<id>@ar). Each field
 * shows the English it translates; empty fields fall back to English on the
 * Arabic site. Same draft → publish workflow as the English editors.
 */
export default async function TranslatePage({ searchParams }: PageProps<"/admin/website/translate">) {
  const key = String((await searchParams).key ?? "");
  if (!supabaseConfigured()) {
    return (
      <>
        <AdminPageHeader title="Arabic version" breadcrumb={[{ href: "/admin/website", label: "Website" }]} />
        <Notice tone="gold" title="Database not connected">
          Translations are saved in Supabase. Until it is connected the Arabic site shows its built-in Arabic and English for anything else.
        </Notice>
      </>
    );
  }
  const def = await translationDef(key);
  if (!def) notFound();
  const staff = await requireStaff(def.permission);
  const row = await loadContentRow(key);

  const saved = (row?.draft ?? row?.published ?? null) as Doc | null;
  const initial = withDefaults(saved, def.current);
  const status = {
    live: Boolean(row?.published),
    unpublished: hasUnpublished(row),
    scheduledAt: row?.scheduled_at ?? null,
    publishedAt: row?.published_at ?? null,
    publishedBy: row?.publishedBy ?? null,
    updatedAt: row?.updated_at ?? null,
    updatedBy: row?.updatedBy ?? null,
  };
  // Same rule as the save action: website copy needs content.publish; content owned by another permission is published by its editors.
  const canPublish = def.permission !== "content.edit" || can(staff.role, "content.publish");

  return (
    <>
      <AdminPageHeader
        title={def.label}
        description={def.description}
        breadcrumb={[{ href: def.englishHref, label: "English version" }]}
        actions={
          def.previewPath ? (
            <LinkButton href={def.previewPath} external>
              <ExternalLink aria-hidden="true" /> View Arabic page
            </LinkButton>
          ) : undefined
        }
      />
      <Notice tone="blue" title="Translating into Arabic">
        Type the Arabic for each field. The English it translates is shown above it. Leave a field empty to show the English there. Photos, links,
        dates and numbers always come from the English version, so lists here follow the English items one to one.
      </Notice>
      <div dir="ltr" className="mt-6">
        <ContentEditor
          key={row?.updated_at ?? "new"}
          contentKey={key}
          initial={initial}
          fields={def.fields}
          reference={def.reference}
          critical={def.critical}
          previewPath={def.previewPath || undefined}
          canPublish={canPublish}
          status={status}
        />
      </div>
    </>
  );
}
