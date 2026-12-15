import type { Metadata } from "next";
import { ContentEditorPage } from "@/components/admin/content-page";

export const metadata: Metadata = { title: "Automated emails" };

export default function Page() {
  return <ContentEditorPage contentKey="automations" back={{ href: "/admin/communications", label: "Communication centre" }} />;
}
