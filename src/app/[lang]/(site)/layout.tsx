import { Suspense, type ReactNode } from "react";
import { Link } from "@/i18n/link";
import { getDictionary } from "@/i18n/server";
import { draftMode } from "next/headers";
import { Eye } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { SmoothScroll } from "@/components/layout/smooth-scroll";
import { ScrollProgress } from "@/components/layout/scroll-progress";
import { RevealObserver } from "@/components/layout/reveal-observer";
import { MagneticButtons } from "@/components/layout/magnetic-buttons";
import { getNavigation, getSettings } from "@/lib/content/store";
import { cn } from "@/lib/utils";

/** Public website chrome: announcement bar, header, footer and scroll effects. */
export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [settings, nav, t] = await Promise.all([getSettings(), getNavigation(), getDictionary()]);

  return (
    <>
      <Suspense>
        <PreviewBanner />
      </Suspense>
      <SiteHeader
        topBar={
          settings.announcementEnabled && settings.announcementText ? (
            <AnnouncementBar
              text={settings.announcementText}
              link={settings.announcementLink}
              tone={settings.announcementTone}
              labels={{ region: t.chrome.announcement, more: t.common.learnMore }}
            />
          ) : undefined
        }
        data={{
          name: settings.name,
          main: nav.main,
          secondary: nav.secondary,
          cta: nav.headerCta,
          email: settings.email,
          address: settings.address,
          logo: settings.logo,
        }}
      />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <SiteFooter />
      <ScrollProgress />
      <SmoothScroll />
      <RevealObserver />
      <MagneticButtons />
    </>
  );
}

function AnnouncementBar({
  text,
  link,
  tone,
  labels,
}: {
  text: string;
  link: { label: string; href: string };
  tone: string;
  labels: { region: string; more: string };
}) {
  return (
    <div
      role="region"
      aria-label={labels.region}
      className={cn(
        "px-4 py-2 text-center text-sm font-medium",
        tone === "green" && "bg-green-700 text-ivory-50",
        tone === "red" && "bg-red-600 text-ivory-50",
        tone !== "green" && tone !== "red" && "bg-gold-metal text-ink-950",
      )}
    >
      <span>{text}</span>
      {link?.href && (
        <Link href={link.href} className="ms-3 underline underline-offset-4 hover:no-underline">
          {link.label || labels.more}
        </Link>
      )}
    </div>
  );
}

/** Shown only to admins previewing unpublished drafts (Draft Mode). */
async function PreviewBanner() {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;
  const t = await getDictionary();
  return (
    <div className="fixed inset-x-3 bottom-3 z-[90] flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-xl bg-ink-950 px-4 py-3 text-sm text-ivory-50 shadow-2xl sm:inset-x-auto sm:end-4">
      <span className="inline-flex items-center gap-2">
        <Eye aria-hidden="true" className="size-4 text-gold-400" /> {t.chrome.previewing}
      </span>
      {/* Full request (route handler clears the preview cookie), not a client navigation. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/api/preview?disable=1" className="font-medium text-gold-400 underline underline-offset-4">
        {t.chrome.exitPreview}
      </a>
    </div>
  );
}
