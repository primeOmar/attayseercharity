import "server-only";
import { sanitizeRichText } from "@/lib/content/sanitize";
import { cn } from "@/lib/utils";

/**
 * Editor HTML on public pages. Sanitized when saved and again here, so even a
 * row edited directly in the database cannot inject scripts.
 */
export function RichText({ html, className, tone = "light" }: { html: string; className?: string; tone?: "light" | "dark" }) {
  if (!html?.trim()) return null;
  return (
    <div
      className={cn("rich-text", tone === "dark" && "rich-text-dark", className)}
      dangerouslySetInnerHTML={{ __html: sanitizeRichText(html) }}
    />
  );
}
