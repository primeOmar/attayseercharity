import Image from "next/image";
import { cn } from "@/lib/utils";
import { site } from "@/content/site";

/** The approved emblem (transparent cut-out of the official logo). */
type Emblem = { src: string; width: number; height: number } | null | undefined;

export function LogoMark({ className, priority = false, emblem }: { className?: string; priority?: boolean; emblem?: Emblem }) {
  const img = emblem ?? site.logo.emblem;
  return (
    <Image
      src={img.src}
      width={img.width}
      height={img.height}
      alt=""
      sizes="64px"
      loading={priority ? "eager" : "lazy"}
      className={cn("h-11 w-auto shrink-0", className)}
    />
  );
}

/**
 * Header / footer lockup: emblem + live-text wordmark.
 * The original lockup uses dark green type designed for white backgrounds;
 * on dark surfaces we set the wordmark in ivory with the gold subline so it
 * stays legible (contrast-safe) while keeping the logo's structure.
 */
export function Logo({
  className,
  tone = "light",
  priority = false,
  emblem,
  words,
}: {
  className?: string;
  tone?: "light" | "dark";
  priority?: boolean;
  /** Logo uploaded in Website settings (replaces the built-in emblem). */
  emblem?: Emblem;
  /** Wordmark in the page language (dictionary `logo`). */
  words?: { mark: string; sub: string };
}) {
  const mark = words?.mark ?? site.shortName;
  const sub = words?.sub ?? "Development Foundation";
  // Arabic letters must not be letter-spaced or upper-cased (it breaks the joins).
  const latin = /^[\x00-\x7F]*$/.test(mark);
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5 sm:gap-3", className)}>
      <LogoMark priority={priority} emblem={emblem} className="h-10 sm:h-11" />
      {/* Very narrow phones (<360px) show the emblem alone; the subline joins from sm. */}
      <span className="hidden min-w-0 flex-col leading-none whitespace-nowrap min-[360px]:flex">
        <span
          className={cn(
            latin ? "font-display text-[1.15rem] tracking-[0.1em] uppercase sm:text-[1.35rem] sm:tracking-[0.12em]" : "font-display text-[1.3rem] font-bold sm:text-[1.5rem]",
            tone === "light" ? "text-ivory-50" : "text-green-800",
          )}
        >
          {mark}
        </span>
        <span
          className={cn(
            latin ? "mt-1 hidden text-[0.6rem] font-semibold tracking-[0.2em] uppercase sm:block" : "mt-0.5 hidden text-[0.8rem] font-semibold sm:block",
            tone === "light" ? "text-gold-400" : "text-gold-800",
          )}
        >
          {sub}
        </span>
      </span>
    </span>
  );
}
