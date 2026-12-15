import type { Metadata } from "next";
import { ContentEditorPage } from "@/components/admin/content-page";

export const metadata: Metadata = { title: "Payment settings" };

export default function Page() {
  return <ContentEditorPage contentKey="payments" back={{ href: "/admin/payments", label: "Payments" }} />;
}
