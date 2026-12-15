import type { Metadata } from "next";
import { ContentEditorPage } from "@/components/admin/content-page";

export const metadata: Metadata = { title: "SEO" };

export default function Page() {
  return <ContentEditorPage contentKey="seo" back={{ href: "/admin/website", label: "Website" }} />;
}
