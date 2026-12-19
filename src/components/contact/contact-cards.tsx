import { Mail, MapPin, Phone } from "lucide-react";
import { site } from "@/content/site";
import { cn } from "@/lib/utils";
import { getSettings } from "@/lib/content/store";
import { getDictionary } from "@/i18n/server";

/** Email / phone / office cards. */
export async function ContactCards({ subject, className }: { subject?: string; className?: string }) {
  const [t, settings] = await Promise.all([getDictionary(), getSettings()]);
  const mailto = `mailto:${site.contact.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
  const items = [
    { key: "email", icon: Mail, label: t.contactPage.email, value: site.contact.email, href: mailto, ltr: true },
    { key: "phone", icon: Phone, label: t.contactPage.telephone, value: site.contact.phone, href: `tel:${site.contact.phone.replace(/\s/g, "")}`, ltr: true },
    {
      key: "office",
      icon: MapPin,
      label: t.contactPage.office,
      // Shown in the page language; the map link searches the English address.
      value: settings.address || site.contact.address,
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.contact.address)}`,
      ltr: false,
    },
  ];

  return (
    <ul className={cn("grid gap-5 md:grid-cols-3", className)}>
      {items.map(({ key, icon: Icon, label, value, href, ltr }, i) => (
        <li key={key} data-reveal data-reveal-delay={i * 90}>
          <a
            href={href}
            {...(key === "office" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="group flex h-full flex-col rounded-photo border border-ink-950/10 bg-white p-7 shadow-[0_24px_50px_-30px_rgb(11_10_8/0.3)] transition-[translate,box-shadow] duration-500 ease-out-expo hover:-translate-y-1 hover:shadow-[0_34px_60px_-30px_rgb(11_10_8/0.4)]"
          >
            <span className="grid size-12 place-items-center rounded-full bg-green-metal text-ivory-50">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <span className="eyebrow mt-6 text-ink-500">{label}</span>
            <span dir={ltr ? "ltr" : undefined} className="mt-2 text-start text-lg leading-snug min-w-0 [overflow-wrap:anywhere] text-ink-950 group-hover:text-green-700">{value}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
