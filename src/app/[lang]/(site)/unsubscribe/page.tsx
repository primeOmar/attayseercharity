import type { Metadata } from "next";
import { Suspense } from "react";
import { Link } from "@/i18n/link";
import { redirect } from "next/navigation";
import { MailX } from "lucide-react";
import { readUnsubscribeToken } from "@/lib/email-links";
import { unsubscribeWithToken } from "@/lib/unsubscribe";
import { getDictionary, getLocale } from "@/i18n/server";
import { formLocale } from "@/i18n/form";
import { localizeHref } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).unsubscribe.title, robots: { index: false, follow: false } };
}

async function confirm(form: FormData) {
  "use server";
  const token = String(form.get("t") ?? "");
  const list = await unsubscribeWithToken(token);
  redirect(localizeHref(list ? `/unsubscribe?done=${list}` : "/unsubscribe?invalid=1", formLocale(form)));
}

export default async function UnsubscribePage({ searchParams }: PageProps<"/[lang]/unsubscribe">) {
  const t = (await getDictionary()).unsubscribe;
  return (
    <section className="grid min-h-[80svh] place-items-center bg-ivory-50 px-[var(--spacing-gutter)] pt-28 pb-20 text-ink-950">
      <div className="w-full max-w-lg rounded-lg border border-ink-950/10 bg-white p-8 text-center sm:p-12">
        <MailX aria-hidden="true" className="mx-auto size-10 text-green-700" />
        <Suspense fallback={<p className="mt-6 text-ink-700">{t.loading}</p>}>
          <Body searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/[lang]/unsubscribe">, "searchParams">) {
  const [q, dict, locale] = await Promise.all([searchParams, getDictionary(), getLocale()]);
  const t = dict.unsubscribe;
  const done = typeof q.done === "string" && (q.done === "projects" || q.done === "reminders" || q.done === "newsletter") ? q.done : null;
  const token = typeof q.t === "string" ? q.t : "";
  const parsed = token ? readUnsubscribeToken(token) : null;

  if (done) {
    return (
      <>
        <h1 className="mt-6 font-display text-4xl">{t.doneTitle}</h1>
        <p className="mt-4 text-ink-700">{t.doneBody(t.lists[done])}</p>
        <p className="mt-6 text-sm text-ink-500">
          {t.changed} <Link href="/account/profile#emails" className="font-medium text-green-700 underline-offset-4 hover:underline">{t.manage}</Link>
        </p>
      </>
    );
  }
  if (!parsed || q.invalid) {
    return (
      <>
        <h1 className="mt-6 font-display text-4xl">{t.invalidTitle}</h1>
        <p className="mt-4 text-ink-700">
          {t.invalidBody[0]} <Link href="/account/profile#emails" className="font-medium text-green-700 underline-offset-4 hover:underline">{t.invalidBody[1]}</Link>{t.invalidBody[2]}
        </p>
      </>
    );
  }
  return (
    <>
      <h1 className="mt-6 font-display text-4xl">{t.confirmTitle}</h1>
      <p className="mt-4 text-ink-700">{t.confirmBody(t.lists[parsed.list])}</p>
      <form action={confirm} className="mt-8">
        <input type="hidden" name="t" value={token} />
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className="rounded-pill bg-ink-950 px-7 py-3 text-sm font-medium text-ivory-50 hover:bg-green-700">
          {t.confirm}
        </button>
      </form>
    </>
  );
}
