import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Image as ImageIcon, LayoutTemplate, Menu, Search, Settings, FilePlus2, ArrowRight } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { can, type Permission } from "@/lib/admin/permissions";
import { contentStates, STATE_LABEL, STATE_TONE } from "@/lib/admin/content-status";
import { AdminPageHeader, Badge, LinkButton, Notice } from "@/components/admin/ui";
import { supabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Website management" };

const CARDS: { href: string; title: string; body: string; icon: typeof Menu; permission: Permission; key?: string }[] = [
  { href: "/admin/website/homepage", title: "Homepage builder", body: "Reorder, show or hide and edit every homepage section.", icon: LayoutTemplate, permission: "content.edit", key: "home" },
  { href: "/admin/website/pages", title: "Pages & content", body: "Headers, text and SEO of About, Donate, Contact and the other pages.", icon: FileText, permission: "content.edit" },
  { href: "/admin/pages", title: "Custom pages", body: "Create new pages with their own address, like /zakat-guide.", icon: FilePlus2, permission: "content.edit" },
  { href: "/admin/website/navigation", title: "Navigation & footer", body: "Header menu, call-to-action button and footer columns.", icon: Menu, permission: "content.edit", key: "navigation" },
  { href: "/admin/media", title: "Media library", body: "Upload and organise photos, videos and documents.", icon: ImageIcon, permission: "media.manage" },
  { href: "/admin/website/seo", title: "SEO", body: "Search titles, social images, indexing and verification.", icon: Search, permission: "seo.edit", key: "seo" },
  { href: "/admin/website/settings", title: "Website settings", body: "Name, logo, contact details, social links, announcement bar, colours.", icon: Settings, permission: "settings.edit", key: "settings" },
];

export default async function WebsiteHub() {
  const staff = await requireStaff("content.edit", "/admin/website");
  const states = await contentStates();
  return (
    <>
      <AdminPageHeader
        title="Website management"
        description="Everything visitors see. Changes are saved as drafts, can be previewed, and only go live when published."
        actions={
          <LinkButton href="/api/preview?enable=1&to=/" external>
            Preview drafts on the site
          </LinkButton>
        }
      />
      {!supabaseConfigured() && (
        <div className="mb-6">
          <Notice tone="gold" title="Database not connected">
            The website is showing its original built-in content. Connect Supabase and run the migrations to edit it here.
          </Notice>
        </div>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {CARDS.filter((c) => can(staff.role, c.permission)).map((c) => {
          const s = c.key ? (states.get(c.key)?.state ?? "original") : null;
          return (
            <li key={c.href}>
              <Link href={c.href} className="group flex h-full flex-col rounded-xl border border-stone-200 bg-white p-5 transition-colors hover:border-stone-300 hover:bg-stone-50">
                <span className="flex items-start justify-between gap-3">
                  <span className="grid size-10 place-items-center rounded-lg bg-green-700/10 text-green-800">
                    <c.icon aria-hidden="true" className="size-5" />
                  </span>
                  {s && <Badge tone={STATE_TONE[s]}>{STATE_LABEL[s]}</Badge>}
                </span>
                <span className="mt-4 text-base font-semibold text-stone-900">{c.title}</span>
                <span className="mt-1 flex-1 text-sm text-stone-600">{c.body}</span>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-green-800">
                  Open <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
