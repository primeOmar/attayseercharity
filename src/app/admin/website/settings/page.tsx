import type { Metadata } from "next";
import { ContentEditorPage } from "@/components/admin/content-page";

export const metadata: Metadata = { title: "Website settings" };

export default function Page() {
  return <ContentEditorPage contentKey="settings" back={{ href: "/admin/website", label: "Website" }} />;
}
