import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MailX } from "lucide-react";
import { readUnsubscribeToken } from "@/lib/email-links";
import { listLabel, unsubscribeWithToken } from "@/lib/unsubscribe";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

async function confirm(form: FormData) {
  "use server";
  const token = String(form.get("t") ?? "");
  const list = await unsubscribeWithToken(token);
  redirect(list ? `/unsubscribe?done=${list}` : "/unsubscribe?invalid=1");
}

export default function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  return (
    <section className="grid min-h-[80svh] place-items-center bg-ivory-50 px-[var(--spacing-gutter)] pt-28 pb-20 text-ink-950">
      <div className="w-full max-w-lg rounded-lg border border-ink-950/10 bg-white p-8 text-center sm:p-12">
        <MailX aria-hidden="true" className="mx-auto size-10 text-green-700" />
        <Suspense fallback={<p className="mt-6 text-ink-700">Loading…</p>}>
          <Body searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/unsubscribe">, "searchParams">) {
  const q = await searchParams;
  const done = typeof q.done === "string" && (q.done === "projects" || q.done === "reminders" || q.done === "newsletter") ? q.done : null;
  const token = typeof q.t === "string" ? q.t : "";
  const parsed = token ? readUnsubscribeToken(token) : null;

  if (done) {
    return (
      <>
        <h1 className="mt-6 font-display text-4xl">You’re unsubscribed.</h1>
        <p className="mt-4 text-ink-700">You won’t receive {listLabel[done]} any more. Receipts for your own gifts will still arrive.</p>
        <p className="mt-6 text-sm text-ink-500">
          Changed your mind? <Link href="/account/profile#emails" className="font-medium text-green-700 underline-offset-4 hover:underline">Manage email preferences</Link>
        </p>
      </>
    );
  }
  if (!parsed || q.invalid) {
    return (
      <>
        <h1 className="mt-6 font-display text-4xl">This link isn’t valid.</h1>
        <p className="mt-4 text-ink-700">
          You can change what we send from your <Link href="/account/profile#emails" className="font-medium text-green-700 underline-offset-4 hover:underline">account</Link>, or reply to any of our emails.
        </p>
      </>
    );
  }
  return (
    <>
      <h1 className="mt-6 font-display text-4xl">Unsubscribe?</h1>
      <p className="mt-4 text-ink-700">Stop receiving {listLabel[parsed.list]} from Attayseer Development Foundation.</p>
      <form action={confirm} className="mt-8">
        <input type="hidden" name="t" value={token} />
        <button type="submit" className="rounded-pill bg-ink-950 px-7 py-3 text-sm font-medium text-ivory-50 hover:bg-green-700">
          Yes, unsubscribe me
        </button>
      </form>
    </>
  );
}
