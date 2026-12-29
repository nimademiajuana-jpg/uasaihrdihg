"use client";

import { Download, FileSpreadsheet } from "lucide-react";

export function SummaryExportLinks() {
  return (
    <>
      <a
        href="/api/export?type=recap"
        download
        onClick={(event) => event.stopPropagation()}
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest hover:underline"
      >
        <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.8} />
        Ekspor Rekap
      </a>
      <a
        href="/api/export?type=audit"
        download
        onClick={(event) => event.stopPropagation()}
        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest hover:underline"
      >
        <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
        Ekspor Audit
      </a>
    </>
  );
}
