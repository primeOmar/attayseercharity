import type { ReactNode } from "react";
import { Link } from "@/i18n/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { getStaff } from "@/lib/admin/session";
import type { Gift } from "@/lib/donor-data";
import { formatDay } from "@/lib/donor-data";
import { Photo } from "@/components/ui/photo";
import type { CampaignWithBody } from "@/lib/campaigns";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";

export async function AdminLink() {
  const staff = await getStaff();
  if (!staff) return null;
  const t = (await getDictionary()).account;
  return (
    <Link
      href="/admin"
      className="flex items-center gap-3 rounded-md px-4 py-2.5 text-sm font-medium text-green-700 transition-colors hover:bg-green-700/10"
    >
      <ShieldCheck aria-hidden="true" className="size-4" />
      {t.admin}
    </Link>
  );
}

export function PanelHeading({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-3 text-green-700">{eyebrow}</p>}
        <h1 className="font-display text-[clamp(2.25rem,1.6rem+2.4vw,3.75rem)] leading-[1.02]">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </header>
  );
}

export function StatCard({ label, value, hint, tone = "light" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "light" | "dark" | "gold" }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-lg p-6",
        tone === "dark" && "bg-green-950 bg-green-deep text-ivory-50",
        tone === "gold" && "bg-wash-gold",
        tone === "light" && "border border-ink-950/10 bg-white",
      )}
    >
      <p className={cn("text-sm", tone === "dark" ? "text-ivory-100/75" : "text-ink-500")}>{label}</p>
      <p className="mt-3 font-display text-[clamp(2rem,1.6rem+1.4vw,2.75rem)] leading-none [overflow-wrap:anywhere]">{value}</p>
      {hint && <p className={cn("mt-3 text-sm", tone === "dark" ? "text-ivory-100/75" : "text-ink-500")}>{hint}</p>}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("min-w-0 rounded-lg border border-ink-950/10 bg-white p-6 sm:p-8", className)}>{children}</section>;
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-lg border border-dashed border-ink-950/20 bg-white/60 p-8 text-center sm:p-12">
      <p className="font-display text-3xl">{title}</p>
      <p className="mx-auto mt-3 max-w-md text-ink-700">{body}</p>
      {action && (
        <Link
          href={action.href}
          className="mt-6 inline-flex items-center gap-2 rounded-pill bg-gold-metal px-6 py-3 text-sm font-medium text-ink-950 hover:brightness-110"
        >
          {action.label}
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </div>
  );
}

const statusTone: Record<Gift["status"], string> = {
  Completed: "bg-green-700/10 text-green-700",
  Processing: "bg-gold-500/15 text-gold-700",
  Refunded: "bg-red-600/10 text-red-700",
};

/** Responsive gift list: cards on phones, a table from md up. */
export async function GiftList({ gifts }: { gifts: Gift[] }) {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.account.list;
  const kind = (g: Gift) => t.kinds[g.kind] ?? g.kind;
  const status = (g: Gift) => t.statuses[g.status] ?? g.status;
  return (
    <>
      <ul className="divide-y divide-ink-950/10 md:hidden">
        {gifts.map((g) => (
          <li key={g.reference}>
            <Link href={`/account/gifts/receipt?ref=${encodeURIComponent(g.reference)}`} className="flex items-start justify-between gap-4 py-4">
              <span className="min-w-0">
                <span className="block font-medium">{g.amountLabel}</span>
                <span className="block truncate text-sm text-ink-500">{g.designation}</span>
                <span className="text-xs text-ink-500">
                  {formatDay(g.date, locale)} · {kind(g)}
                </span>
              </span>
              <span className={cn("shrink-0 rounded-pill px-2.5 py-1 text-xs font-medium", statusTone[g.status])}>{status(g)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-start text-sm md:table">
        <thead className="text-ink-500">
          <tr className="border-b border-ink-950/10">
            <th scope="col" className="py-3 pe-4 font-medium">{t.date}</th>
            <th scope="col" className="py-3 pe-4 font-medium">{t.amount}</th>
            <th scope="col" className="py-3 pe-4 font-medium">{t.designation}</th>
            <th scope="col" className="py-3 pe-4 font-medium">{t.type}</th>
            <th scope="col" className="py-3 pe-4 font-medium">{t.status}</th>
            <th scope="col" className="py-3 font-medium"><span className="sr-only">{t.receipt}</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-950/10">
          {gifts.map((g) => (
            <tr key={g.reference}>
              <td className="py-4 pe-4 whitespace-nowrap">{formatDay(g.date, locale)}</td>
              <td className="py-4 pe-4 font-medium">{g.amountLabel}</td>
              <td className="py-4 pe-4">{g.designation}</td>
              <td className="py-4 pe-4">{kind(g)}</td>
              <td className="py-4 pe-4">
                <span className={cn("rounded-pill px-2.5 py-1 text-xs font-medium", statusTone[g.status])}>{status(g)}</span>
              </td>
              <td className="py-4 text-end">
                {g.status === "Completed" && (
                  <Link href={`/account/gifts/receipt?ref=${encodeURIComponent(g.reference)}`} className="font-medium text-green-700 underline-offset-4 hover:underline">
                    {t.receipt}
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export async function ProjectTile({ project }: { project: CampaignWithBody }) {
  const t = (await getDictionary()).account.tile;
  const giveHref = `/donate?for=${encodeURIComponent(project.slug)}#give`;
  const pct = project.goal && project.raised != null ? Math.min(100, Math.round((project.raised / project.goal) * 100)) : null;
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-ink-950/10 bg-white">
      <div className="relative aspect-[16/10] overflow-hidden">
        <Photo image={project.image} alt="" fill sizes="(min-width: 1024px) 30vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
        {project.when && (
          <span className="absolute start-3 top-3 rounded-pill bg-ivory-50/95 px-3 py-1 text-xs font-medium text-ink-950">{project.when}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="font-display text-2xl leading-tight">{project.title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-700">{project.summary}</p>
        {pct != null && (
          <div className="mt-4" aria-label={t.funded(pct)}>
            <div className="h-1.5 overflow-hidden rounded-full bg-ink-950/10">
              <div className="h-full rounded-full bg-green-700" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-ink-500">{t.funded(pct)}</p>
          </div>
        )}
        <div className="mt-auto flex flex-wrap gap-3 pt-6">
          <Link href={giveHref} className="inline-flex items-center gap-2 rounded-pill bg-gold-metal px-5 py-2.5 text-sm font-medium text-ink-950 hover:brightness-110">
            {t.contribute}
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
          <Link href={`/campaigns/${project.slug}`} className="inline-flex items-center rounded-pill border border-ink-950/20 px-5 py-2.5 text-sm font-medium hover:border-ink-950">
            {t.details}
          </Link>
        </div>
      </div>
    </article>
  );
}

export async function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  const t = (await getDictionary()).account;
  return (
    <div aria-busy="true" aria-label={t.loading} className="animate-pulse">
      <div className="h-4 w-32 rounded bg-ink-950/10" />
      <div className="mt-4 h-12 w-2/3 rounded bg-ink-950/10" />
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-36 rounded-lg bg-ink-950/[0.06]" />
        ))}
      </div>
      <div className="mt-8 space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="h-14 rounded-md bg-ink-950/[0.05]" />
        ))}
      </div>
    </div>
  );
}
