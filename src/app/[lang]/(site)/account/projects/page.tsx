import { Suspense } from "react";
import { Link } from "@/i18n/link";
import { BellRing } from "lucide-react";
import { requireDonor } from "@/lib/auth";
import { getCampaigns } from "@/lib/campaigns";
import { getPrograms } from "@/lib/content/public";
import { Card, PanelHeading, PanelSkeleton, ProjectTile } from "../parts";
import { getDictionary, getLocale } from "@/i18n/server";

export async function generateMetadata() {
  return { title: (await getDictionary()).account.nav.projects };
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={0} />}>
      <Projects />
    </Suspense>
  );
}

async function Projects() {
  const donor = await requireDonor("/account/projects");
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.account.projects;
  const [campaigns, causes] = await Promise.all([getCampaigns(locale), getPrograms(locale)]);
  return (
    <>
      <PanelHeading eyebrow={t.eyebrow} title={t.title} />

      {!donor.notifyProjects && (
        <Card className="mb-8 flex flex-wrap items-center justify-between gap-4 bg-wash-green">
          <p className="flex items-center gap-3 text-ink-700">
            <BellRing aria-hidden="true" className="size-5 shrink-0 text-green-700" />
            {t.hear}
          </p>
          <Link href="/account/profile#emails" className="text-sm font-medium text-green-700 underline-offset-4 hover:underline">
            {t.turnOn}
          </Link>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {campaigns.map((p) => (
          <ProjectTile key={p.slug} project={p} />
        ))}
      </div>

      <section className="mt-14">
        <h2 className="font-display text-3xl">{t.orProgramme}</h2>
        <ul className="mt-6 flex flex-wrap gap-3">
          {causes.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/donate?for=${c.slug}#give`}
                className="inline-flex rounded-pill border border-ink-950/20 px-5 py-2.5 transition-colors hover:border-green-700 hover:bg-green-700 hover:text-ivory-50"
              >
                {c.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
