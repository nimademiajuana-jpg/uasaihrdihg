"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "Cetak Sertifikat" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary btn-sm no-print">
      <Printer className="h-3.5 w-3.5" strokeWidth={1.8} />
      {label}
    </button>
  );
}
