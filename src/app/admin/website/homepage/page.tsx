import type { Metadata } from "next";
import { ContentEditorPage } from "@/components/admin/content-page";

export const metadata: Metadata = { title: "Homepage builder" };

export default function Page() {
  return <ContentEditorPage contentKey="home" back={{ href: "/admin/website", label: "Website" }} />;
}
