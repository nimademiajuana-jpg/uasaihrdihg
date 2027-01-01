import { ChevronDown, FileSearch } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import type { EvidenceRef } from "@/lib/types";

export function EvidenceReferences({ refs }: { refs: EvidenceRef[] }) {
  return (
    <details className="card group overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-semibold text-muted transition-colors hover:bg-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ihg/30 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <FileSearch className="h-3.5 w-3.5 shrink-0 text-navy" strokeWidth={1.9} />
          <span className="group-open:hidden">Lihat referensi bukti audit ({refs.length})</span>
          <span className="hidden group-open:inline">Tutup referensi bukti audit</span>
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
          strokeWidth={2}
        />
      </summary>
      <div className="border-t border-line">
        {refs.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-muted">Belum ada referensi bukti audit untuk trainee ini.</p>
        ) : (
          <div className="px-4 py-4 sm:px-5">
            <ul className="space-y-2">
              {refs.map((ref) => (
                <li
                  key={`${ref.log_id}-${ref.action}`}
                  className="flex items-start gap-3 rounded-xl border border-line bg-surface/50 px-3 py-2.5"
                >
                  <span className="mt-0.5 shrink-0 rounded-md bg-navy px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    log #{ref.log_id}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium leading-relaxed text-ink">{ref.label}</p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      <span className="font-mono">{ref.action}</span> · {formatDateTime(ref.created_at)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              Setiap referensi merujuk baris asli pada tabel audit log sehingga dapat ditelusuri kembali.
            </p>
          </div>
        )}
      </div>
    </details>
  );
}
