import { Link } from "@/i18n/link";
import { getDictionary, getLocale } from "@/i18n/server";
import { LanguageSwitch } from "./language-switch";
import { ArrowUp, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { site } from "@/content/site";
import { Logo } from "@/components/ui/logo";
import { NewsletterForm } from "@/components/forms/newsletter-form";
import { getDocument, getNavigation, getSettings } from "@/lib/content/store";
import { whatsappHref } from "@/lib/utils";
import { ValuesMarquee } from "./values-marquee";

/** Cached so the year doesn't break static prerendering under Cache Components. */
async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

const socialLabels = {
  facebook: "Facebook",
  instagram: "Instagram",
  x: "X (Twitter)",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  tiktok: "TikTok",
} as const;

/** Header/footer data comes from Website settings and Navigation in the admin. */
export async function SiteFooter() {
  const [settings, nav, about, t] = await Promise.all([getSettings(), getNavigation(), getDocument("about"), getDictionary()]);
  const locale = await getLocale();
  const marqueeItems = [...(about.values as string[]), t.footer.partnership];

  // Break the tagline after its first sentence or clause, keeping the punctuation.
  const [taglineFirst, ...taglineTail] = settings.tagline.split(/(?<=[.,])\s+/);
  const taglineRest = taglineTail.join(" ");
  const socials = (Object.keys(socialLabels) as (keyof typeof socialLabels)[]).filter((k) => settings[k]);
  const phones = settings.phones.filter(Boolean);
  const wa = whatsappHref(settings.whatsapp);

  return (
    <footer data-snap-end data-surface="dark" className="relative bg-green-950 bg-green-deep pt-1 pb-10 text-ivory-100">
      {/* Red · gold · green band — the open book's page edges from the logo */}
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-stripe" />
      <ValuesMarquee items={marqueeItems} srLabel={t.footer.valuesAndPartners(marqueeItems.join(t.common.listSeparator))} />
      <div className="container-site mt-16 sm:mt-24">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-display text-display-md text-ivory-50">
              {taglineFirst}
              {taglineRest && (
                <>
                  <br />
                  <span className="pe-[0.08em] italic text-gold-metal">{taglineRest}</span>
                </>
              )}
            </p>
            {nav.footerBlurb && <p className="mt-6 max-w-md leading-relaxed text-ivory-200/90">{nav.footerBlurb}</p>}
            {nav.showNewsletter && (
              <div className="mt-10 max-w-md">
                <p className="mb-2 text-sm text-ivory-200/90">{t.footer.newsletterLead}</p>
                <NewsletterForm />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 sm:gap-10 lg:col-span-7 lg:gap-6 lg:ps-10 xl:gap-10">
            {nav.footer.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <h2 className="eyebrow mb-5 tracking-[0.16em] text-ivory-200/75 xl:tracking-[0.22em]">{group.title}</h2>
                <ul className="space-y-3">
                  {group.items.map((item) => (
                    <li key={`${item.href}-${item.label}`}>
                      <Link href={item.href} className="text-[0.95rem] text-ivory-100/85 transition-colors hover:text-gold-400">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}

            <div className="col-span-2 sm:col-span-3">
              <h2 className="eyebrow mb-5 text-ivory-200/75">{t.footer.contact}</h2>
              {/* One item per line: a long email can't be squeezed into an equal-width
                  column without overflowing into its neighbour. */}
              <address className="flex flex-col gap-3.5 text-[0.95rem] text-ivory-100/85 not-italic">
                <a href={`mailto:${settings.email}`} className="flex min-w-0 items-start gap-3 transition-colors hover:text-gold-400">
                  <Mail aria-hidden="true" className="mt-[0.2em] size-4 shrink-0 text-gold-400" />
                  <span dir="ltr" className="min-w-0 [overflow-wrap:anywhere]">{settings.email}</span>
                </a>
                {phones.map((phone) => (
                  <a
                    key={phone}
                    href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                    className="flex min-w-0 items-start gap-3 whitespace-nowrap transition-colors hover:text-gold-400"
                  >
                    <Phone aria-hidden="true" className="mt-[0.2em] size-4 shrink-0 text-gold-400" />
                    <span dir="ltr">{phone}</span>
                  </a>
                ))}
                {wa && (
                  <a href={wa} target="_blank" rel="noopener" className="flex min-w-0 items-start gap-3 transition-colors hover:text-gold-400">
                    <MessageCircle aria-hidden="true" className="mt-[0.2em] size-4 shrink-0 text-gold-400" />
                    {t.footer.whatsapp}
                  </a>
                )}
                {settings.address && (
                  <span className="flex min-w-0 items-start gap-3">
                    <MapPin aria-hidden="true" className="mt-[0.2em] size-4 shrink-0 text-gold-400" />
                    <span className="min-w-0 whitespace-pre-line">{settings.address}</span>
                  </span>
                )}
              </address>
              {socials.length > 0 && (
                <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
                  {socials.map((k) => (
                    <li key={k}>
                      <a href={settings[k] as string} rel="me noopener" target="_blank" className="text-sm hover:text-gold-400">
                        {socialLabels[k]}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-6 border-t border-ivory-100/10 pt-8 text-sm text-ivory-200/75 sm:mt-20 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Logo emblem={settings.logo} words={t.logo} />
            {/* The name in the other language beside the logo. */}
            {locale === "ar" ? (
              <span lang="en" dir="ltr" className="text-sm whitespace-nowrap text-ivory-200/90">
                {site.name}
              </span>
            ) : (
              <span lang="ar" dir="rtl" className="text-base whitespace-nowrap text-ivory-200/90">
                {site.nameArabic}
              </span>
            )}
            <LanguageSwitch className="-ms-2" />
          </div>
          <p className="lg:text-center">
            © <CopyrightYear /> {settings.copyright || t.footer.rightsReserved(settings.name)}
          </p>
          <a href="#top" className="eyebrow inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-ivory-100 hover:text-gold-400">
            {t.footer.backToTop} <ArrowUp aria-hidden="true" className="size-3.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}
