import type { Metadata } from "next";
import { ContentEditorPage } from "@/components/admin/content-page";

export const metadata: Metadata = { title: "Navigation & footer" };

export default function Page() {
  return <ContentEditorPage contentKey="navigation" back={{ href: "/admin/website", label: "Website" }} />;
}
