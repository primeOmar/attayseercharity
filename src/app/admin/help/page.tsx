import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/admin/session";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/admin/permissions";
import { AdminPageHeader, Panel } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Help" };

const TOPICS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Draft, preview, publish",
    body: (
      <>
        Website changes are saved as <strong>drafts</strong> first. Use <strong>Preview</strong> to see drafts on the real site (a yellow bar shows you’re in preview), then{" "}
        <strong>Publish</strong>. <strong>Schedule</strong> publishes automatically at a set time. <strong>Discard draft</strong> returns to the live version.
      </>
    ),
  },
  {
    title: "Homepage builder",
    body: "Drag sections to reorder, use the eye icon to hide one, and open a section to edit its text, photos and buttons. Banner sections can be added, duplicated and deleted. Cards for programmes, campaigns, stories, testimonials and partners come from their own lists.",
  },
  {
    title: "Original content",
    body: "Until something is published from the dashboard, the website shows its original built-in content. Lists such as Programmes or News offer an “Import existing” button so you can edit those items here without the site changing.",
  },
  {
    title: "Donations are provider-verified",
    body: "Every donation comes from Paystack (webhook, verification or the nightly sync). Nobody can mark a payment as successful by hand. Use Re-verify on a donation to refresh it, and Sync on the Payments page to catch anything missed. Refunds are requested through Paystack and the record updates when Paystack confirms.",
  },
  {
    title: "Campaign totals",
    body: "Raised = verified online gifts for the campaign + the offline amount your team records (cash, bank transfers, in kind). Don’t include online gifts in the offline figure.",
  },
  {
    title: "Emails and consent",
    body: "Bulk emails only go to people who agreed: donors who opted in, newsletter subscribers, approved volunteers and event registrants. Marketing emails carry a personal unsubscribe link. Every email sent is listed in the Communication centre history.",
  },
  {
    title: "Photos",
    body: "Upload in the Media library or straight from any image field. Always add alt text describing the photo. Replacing a file keeps its address, so every page using it updates.",
  },
  {
    title: "Exports",
    body: "Most lists have Export CSV. Exports include personal data — store them securely and delete them when no longer needed. Every export is recorded in the audit log.",
  },
];

export default async function Help() {
  const staff = await requireStaff("dashboard.view", "/admin/help");
  return (
    <>
      <AdminPageHeader title="Help" description="How the dashboard works. For anything else, contact your super administrator." />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="grid gap-4 sm:grid-cols-2">
          {TOPICS.map((t) => (
            <Panel key={t.title} title={t.title}>
              <p className="text-sm leading-relaxed text-stone-700">{t.body}</p>
            </Panel>
          ))}
        </div>
        <aside className="space-y-4">
          <Panel title="Your access">
            <p className="text-sm font-medium text-stone-900">{ROLE_LABELS[staff.role]}</p>
            <p className="mt-1 text-sm text-stone-600">{ROLE_DESCRIPTIONS[staff.role]}</p>
          </Panel>
          <Panel title="Keyboard">
            <p className="text-sm text-stone-700">
              Press <kbd className="rounded border border-stone-300 bg-stone-50 px-1.5 text-xs">/</kbd> to search from any page.
            </p>
          </Panel>
          <Panel title="Shortcuts">
            <ul className="space-y-1.5 text-sm">
              <li><Link href="/admin/website/homepage" className="text-green-800 hover:underline">Edit the homepage</Link></li>
              <li><Link href="/admin/news/edit" className="text-green-800 hover:underline">Write a news story</Link></li>
              <li><Link href="/admin/campaigns/edit" className="text-green-800 hover:underline">Start a campaign</Link></li>
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}
