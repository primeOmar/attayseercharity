import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentEditorPage } from "@/components/admin/content-page";
import { contentDef } from "@/lib/content/registry";

export const metadata: Metadata = { title: "Edit page" };

/** Editor for a built-in page header (page:<route>) or a page document (about, privacy). */
export default async function Page({ searchParams }: PageProps<"/admin/website/document">) {
  const key = String((await searchParams).key ?? "");
  if (!(key.startsWith("page:") || key === "about" || key === "privacy") || !contentDef(key)) notFound();
  return <ContentEditorPage contentKey={key} back={{ href: "/admin/website/pages", label: "Pages & content" }} />;
}
