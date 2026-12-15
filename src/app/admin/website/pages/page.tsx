import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { BUILT_IN_PAGES } from "@/lib/content/documents";
import { contentStates, STATE_LABEL, STATE_TONE } from "@/lib/admin/content-status";
import { AdminPageHeader, Badge, LinkButton, Panel, Table, Td, Th } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Pages & content" };

export default async function PagesAdmin() {
  await requireStaff("content.edit", "/admin/website/pages");
  const states = await contentStates();
  const rows = [
    ...BUILT_IN_PAGES.map((p) => ({ key: `page:${p.key}`, label: p.label, path: p.path, what: "Header, introduction & SEO" })),
    { key: "about", label: "About — body", path: "/about", what: "Vision, mission, values, leadership" },
    { key: "privacy", label: "Privacy policy — body", path: "/privacy", what: "Policy sections" },
  ].sort((a, b) => a.path.localeCompare(b.path));

  return (
    <>
      <AdminPageHeader
        title="Pages & content"
        description="Edit the built-in pages of the website. To add a brand-new page with its own address, use Custom pages."
        breadcrumb={[{ href: "/admin/website", label: "Website" }]}
        actions={<LinkButton href="/admin/pages" variant="primary">Custom pages</LinkButton>}
      />
      <Panel padded={false}>
        <div className="px-4 sm:px-5">
          <Table>
            <thead>
              <tr>
                <Th>Page</Th>
                <Th>Address</Th>
                <Th>Editable</Th>
                <Th>Status</Th>
                <Th>Last change</Th>
                <Th className="text-right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const s = states.get(r.key) ?? { state: "original" as const, updatedAt: null };
                return (
                  <tr key={r.key} className="hover:bg-stone-50">
                    <Td className="font-medium text-stone-900">
                      <Link href={`/admin/website/document?key=${encodeURIComponent(r.key)}`} className="hover:underline">
                        {r.label}
                      </Link>
                    </Td>
                    <Td>
                      <a href={r.path} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-stone-600 hover:text-stone-900">
                        {r.path} <ExternalLink aria-hidden="true" className="size-3" />
                      </a>
                    </Td>
                    <Td className="text-stone-500">{r.what}</Td>
                    <Td>
                      <Badge tone={STATE_TONE[s.state]}>{STATE_LABEL[s.state]}</Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-stone-500">{s.updatedAt ? formatDateTime(s.updatedAt) : "—"}</Td>
                    <Td className="text-right">
                      <LinkButton size="sm" href={`/admin/website/document?key=${encodeURIComponent(r.key)}`}>
                        Edit
                      </LinkButton>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      </Panel>
    </>
  );
}
