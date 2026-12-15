"use client";

import { Printer } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass("secondary")}>
      <Printer aria-hidden="true" /> Print / save as PDF
    </button>
  );
}
