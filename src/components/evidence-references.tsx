import { FileSearch } from "lucide-react";
import { CollapsibleSection } from "@/components/collapsible-section";
import { formatDateTime } from "@/lib/format";
import type { EvidenceRef } from "@/lib/types";

export function EvidenceReferences({ refs }: { refs: EvidenceRef[] }) {
  return (
    <CollapsibleSection
      title="Referensi Bukti Audit"
      description={
        refs.length === 0
          ? "Belum ada baris audit log yang dirujuk."
          : `${refs.length} baris audit log yang dirujuk untuk pemeriksaan.`
      }
      icon={<FileSearch className="h-[18px] w-[18px]" strokeWidth={1.8} />}
    >
      {refs.length === 0 ? (
        <p className="px-5 py-8 text-center text-xs text-muted">Belum ada referensi bukti audit untuk trainee ini.</p>
      ) : (
        <div className="px-5 py-4">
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
    </CollapsibleSection>
  );
}
