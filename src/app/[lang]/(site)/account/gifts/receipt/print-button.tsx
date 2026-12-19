"use client";

import { Printer } from "lucide-react";

/** Opens the browser's print dialog — "Save as PDF" gives a downloadable receipt. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-pill bg-ink-950 px-5 py-2.5 text-sm font-medium text-ivory-50 hover:bg-green-700"
    >
      <Printer aria-hidden="true" className="size-4" />
      {label}
    </button>
  );
}
