import { Suspense } from "react";
import Link from "next/link";
import { BellRing, FileText, HeartHandshake, Repeat } from "lucide-react";
import { routes } from "@/content/routes";
import { images } from "@/content/images";
import { routeMetadata } from "@/components/layout/page-shell";
import { Photo } from "@/components/ui/photo";
import { Eyebrow } from "@/components/ui/primitives";
import { LoginForm } from "./login-form";

export const metadata = routeMetadata(routes.login);

const perks = [
  {
    Icon: HeartHandshake,
    title: "Every gift in one place",
    body: "Your full giving history and where it went.",
  },
  {
    Icon: FileText,
    title: "Receipts on demand",
    body: "View and print a receipt for any donation.",
  },
  {
    Icon: Repeat,
    title: "Manage monthly giving",
    body: "Update your card or pause at any time.",
  },
  {
    Icon: BellRing,
    title: "First to hear",
    body: "Get notified when new projects launch (if you choose).",
  },
];

/** Passwordless sign-in / sign-up (email link + code). Static page; the form reads ?next on the client. */
export default function LoginPage() {
  return (
    <section className="grid min-h-[100svh] bg-ivory-50 pt-20 lg:grid-cols-2 lg:pt-0">
      <div className="flex items-start px-[var(--spacing-gutter)] py-10 sm:py-16 lg:items-center lg:px-16 xl:px-24">
        <div className="mx-auto w-full max-w-md lg:mx-0">
          <Eyebrow tone="green">{routes.login.eyebrow}</Eyebrow>
          <h1 className="mt-6 font-display text-display-md text-ink-950">
            {routes.login.title}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-700">
            Sign in or create your donor account with just your email.
          </p>
          <div className="mt-10">
            <Suspense fallback={<div className="h-52" aria-hidden="true" />}>
              <LoginForm />
            </Suspense>
          </div>
          <p className="mt-10 text-sm text-ink-500">
            Just want to give?{" "}
            <Link
              href="/donate#give"
              className="font-medium text-green-700 underline-offset-4 hover:underline"
            >
              Donate without an account
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Inset photo card: starts below the header, so the header stays on the light surface. */}
      <div className="hidden lg:block lg:py-24 lg:pr-[var(--spacing-gutter)]">
        <div className="relative isolate flex h-full items-end overflow-hidden rounded-photo bg-green-950">
          <Photo
            image={images.heroSchoolWalk}
            alt=""
            fill
            sizes="50vw"
            className="-z-10 object-cover opacity-60"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-t from-green-950 via-green-950/60 to-transparent"
          />
          <ul className="grid gap-6 p-12 xl:p-16">
            {perks.map(({ Icon, title, body }) => (
              <li key={title} className="flex gap-4 text-ivory-50">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ivory-50/10 text-gold-400">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span>
                  <span className="block font-display text-2xl">{title}</span>
                  <span className="text-ivory-100/80">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
