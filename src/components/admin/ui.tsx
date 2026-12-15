import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

/* Admin design system: white surfaces on a warm-neutral canvas, charcoal type,
   brand red / gold / green as accents only. Server-safe (no hooks). */

export function AdminPageHeader({
  title,
  description,
  actions,
  breadcrumb,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumb?: { href: string; label: string }[];
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {breadcrumb?.length ? (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-sm text-stone-500">
            {breadcrumb.map((b, i) => (
              <span key={b.href} className="inline-flex items-center gap-1">
                {i > 0 && <ChevronRight aria-hidden="true" className="size-3.5" />}
                <Link href={b.href} className="hover:text-stone-900">
                  {b.label}
                </Link>
              </span>
            ))}
          </nav>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-3xl text-sm text-stone-600 sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  padded = true,
  id,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  padded?: boolean;
  id?: string;
}) {
  return (
    <section id={id} className={cn("min-w-0 rounded-xl border border-stone-200 bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)]", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-[0.95rem] font-semibold text-stone-900">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-stone-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn(padded && "p-4 sm:p-5")}>{children}</div>
    </section>
  );
}

export function Kpi({
  label,
  value,
  hint,
  tone = "neutral",
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "neutral" | "green" | "gold" | "red";
  href?: string;
}) {
  const bar = { neutral: "bg-stone-300", green: "bg-green-700", gold: "bg-gold-500", red: "bg-red-600" }[tone];
  const inner = (
    <>
      <span aria-hidden="true" className={cn("absolute inset-y-3 left-0 w-1 rounded-r", bar)} />
      <p className="text-[0.8rem] font-medium text-stone-500">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-stone-900 tabular-nums [overflow-wrap:anywhere]">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </>
  );
  const cls = "relative block min-w-0 rounded-xl border border-stone-200 bg-white py-4 pr-4 pl-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]";
  return href ? (
    <Link href={href} className={cn(cls, "transition-colors hover:border-stone-300 hover:bg-stone-50")}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

const badgeTones = {
  green: "bg-green-700/10 text-green-800 ring-green-700/20",
  gold: "bg-gold-500/15 text-gold-800 ring-gold-600/25",
  red: "bg-red-600/10 text-red-700 ring-red-600/20",
  blue: "bg-sky-600/10 text-sky-800 ring-sky-600/20",
  neutral: "bg-stone-100 text-stone-700 ring-stone-300/60",
} as const;
export type BadgeTone = keyof typeof badgeTones;

export function Badge({ tone = "neutral", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", badgeTones[tone], className)}>
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, BadgeTone> = {
  published: "green",
  active: "green",
  successful: "green",
  approved: "green",
  sent: "green",
  processed: "green",
  subscribed: "green",
  registered: "green",
  attended: "green",
  draft: "neutral",
  inactive: "neutral",
  archived: "neutral",
  skipped: "neutral",
  scheduled: "blue",
  upcoming: "blue",
  new: "blue",
  contacted: "blue",
  pending: "gold",
  paused: "gold",
  completed: "neutral",
  failed: "red",
  rejected: "red",
  cancelled: "red",
  refunded: "red",
  suspended: "red",
  deactivated: "red",
  unsubscribed: "neutral",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}</Badge>;
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-stone-100 text-stone-500">{icon ?? <Inbox aria-hidden="true" className="size-5" />}</span>
      <p className="mt-4 font-semibold text-stone-900">{title}</p>
      {body && <p className="mt-1 max-w-md text-sm text-stone-500">{body}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "gold", title, children }: { tone?: "gold" | "red" | "green" | "blue"; title?: string; children: ReactNode }) {
  const cls = {
    gold: "border-gold-500/40 bg-gold-500/10 text-gold-900",
    red: "border-red-600/30 bg-red-600/5 text-red-800",
    green: "border-green-700/25 bg-green-700/5 text-green-900",
    blue: "border-sky-600/25 bg-sky-600/5 text-sky-900",
  }[tone];
  return (
    <div role={tone === "red" ? "alert" : "status"} className={cn("rounded-lg border px-4 py-3 text-sm", cls)}>
      {title && <p className="font-semibold">{title}</p>}
      <div className={cn(title && "mt-0.5")}>{children}</div>
    </div>
  );
}

const btn = {
  primary: "bg-stone-900 text-white hover:bg-stone-800",
  brand: "bg-green-700 text-white hover:bg-green-800",
  secondary: "border border-stone-300 bg-white text-stone-800 hover:bg-stone-50",
  ghost: "text-stone-700 hover:bg-stone-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
  "danger-outline": "border border-red-600/40 bg-white text-red-700 hover:bg-red-50",
} as const;
export type ButtonVariant = keyof typeof btn;

export const buttonClass = (variant: ButtonVariant = "secondary", size: "sm" | "md" = "md") =>
  cn(
    "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0",
    size === "sm" ? "h-8 px-2.5 text-[0.8rem]" : "h-9 px-3.5 text-sm",
    btn[variant],
  );

export function LinkButton({
  href,
  children,
  variant = "secondary",
  size = "md",
  className,
  external,
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  className?: string;
  external?: boolean;
}) {
  return external ? (
    <a href={href} target="_blank" rel="noopener" className={cn(buttonClass(variant, size), className)}>
      {children}
    </a>
  ) : (
    <Link href={href} className={cn(buttonClass(variant, size), className)}>
      {children}
    </Link>
  );
}

/* ── Tables ──────────────────────────────────────────────────────────────── */

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("-mx-4 overflow-x-auto sm:-mx-5", className)}>
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className, sort, current, dir, params }: {
  children: ReactNode;
  className?: string;
  /** Column key this header sorts by (renders a link). */
  sort?: string;
  current?: string;
  dir?: "asc" | "desc";
  params?: Record<string, string | undefined>;
}) {
  let content: ReactNode = children;
  if (sort && params) {
    const active = current === sort;
    const nextDir = active && dir === "desc" ? "asc" : "desc";
    const q = new URLSearchParams(Object.entries({ ...params, sort, dir: nextDir, page: undefined }).filter(([, v]) => v) as [string, string][]);
    content = (
      <Link href={`?${q}`} className="inline-flex items-center gap-1 hover:text-stone-900">
        {children}
        {active && (dir === "asc" ? <ArrowUp aria-hidden="true" className="size-3" /> : <ArrowDown aria-hidden="true" className="size-3" />)}
      </Link>
    );
  }
  return (
    <th
      scope="col"
      aria-sort={sort && current === sort ? (dir === "asc" ? "ascending" : "descending") : undefined}
      className={cn("border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-semibold tracking-wide text-stone-500 uppercase first:pl-4 sm:first:pl-5 last:pr-4 sm:last:pr-5", className)}
    >
      {content}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("border-b border-stone-100 px-4 py-3 align-middle text-stone-700 first:pl-4 sm:first:pl-5 last:pr-4 sm:last:pr-5", className)}>{children}</td>;
}

export function Pagination({ page, pageSize, total, params }: { page: number; pageSize: number; total: number; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, page: p > 1 ? String(p) : undefined }).filter(([, v]) => v) as [string, string][]);
    return `?${q}`;
  };
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-stone-500">
      <p>
        {total ? (
          <>
            Showing <span className="font-medium text-stone-800">{from.toLocaleString()}–{to.toLocaleString()}</span> of{" "}
            <span className="font-medium text-stone-800">{total.toLocaleString()}</span>
          </>
        ) : (
          "No results"
        )}
      </p>
      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1">
          {page > 1 ? (
            <Link href={href(page - 1)} className={buttonClass("secondary", "sm")} aria-label="Previous page">
              <ChevronLeft aria-hidden="true" />
            </Link>
          ) : (
            <span className={cn(buttonClass("secondary", "sm"), "opacity-50")} aria-hidden="true">
              <ChevronLeft />
            </span>
          )}
          <span className="px-2 tabular-nums">
            {page} / {pages}
          </span>
          {page < pages ? (
            <Link href={href(page + 1)} className={buttonClass("secondary", "sm")} aria-label="Next page">
              <ChevronRight aria-hidden="true" />
            </Link>
          ) : (
            <span className={cn(buttonClass("secondary", "sm"), "opacity-50")} aria-hidden="true">
              <ChevronRight />
            </span>
          )}
        </nav>
      )}
    </div>
  );
}

/* ── Definition list for detail pages ────────────────────────────────────── */

export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-stone-100">
      {items.map((i) => (
        <div key={i.label} className="grid gap-1 py-2.5 text-sm sm:grid-cols-[11rem_1fr] sm:gap-4">
          <dt className="text-stone-500">{i.label}</dt>
          <dd className="min-w-0 text-stone-900 [overflow-wrap:anywhere]">{i.value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-stone-100" />
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="space-y-6">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-stone-200/70" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-white" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-white" />
    </div>
  );
}

/** Search params from Next (string | string[] | undefined) → plain strings. */
export function flatParams(sp: Record<string, string | string[] | undefined>) {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(sp)) out[k] = Array.isArray(v) ? v[0] : v;
  return out;
}

export function pageNumber(v: string | undefined) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export const filterInput =
  "h-9 min-w-0 rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none";
