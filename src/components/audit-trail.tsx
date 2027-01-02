import { ChevronDown, History } from "lucide-react";
import {
  ACTION_LABELS,
  APPROVAL_LABELS,
  DECISION_LABELS,
  ROLE_LABELS,
} from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/format";
import type { AuditLogRow } from "@/lib/types";

function parseMeta(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function detailFor(log: AuditLogRow): string | null {
  const meta = parseMeta(log.metadata_json);
  switch (log.action) {
    case "submission.reviewed": {
      const title = typeof meta.module_title === "string" ? meta.module_title : "Item";
      const status = typeof meta.status === "string" ? APPROVAL_LABELS[meta.status] ?? meta.status : "";
      const note = typeof meta.note === "string" && meta.note ? ` — “${meta.note}”` : "";
      return `${title}: ${status}${note}`;
    }
    case "submission.updated_by_trainee":
      return "Trainee mengubah item yang sudah ditinjau; status tinjauan direset.";
    case "journey.confirmed": {
      const approved = Number(meta.approved_count ?? 0);
      const total = Number(meta.total_items ?? 0);
      const partial = Number(meta.is_partial ?? 0) === 1;
      const note = typeof meta.note === "string" && meta.note ? ` — “${meta.note}”` : "";
      return `Permintaan kelulusan ${approved}/${total} item${partial ? " (parsial)" : " (lengkap)"}${note}`;
    }
    case "ai.generated": {
      const mastery =
        meta.mastery_percent !== undefined && meta.mastery_percent !== null
          ? ` ${String(meta.mastery_percent)}% dikuasai ·`
          : "";
      return `Ringkasan penguasaan dibuat ·${mastery} model ${String(meta.model ?? "—")}`;
    }
    case "ai.overridden": {
      const notes = typeof meta.override_notes === "string" && meta.override_notes ? ` — “${meta.override_notes}”` : "";
      const mastery =
        meta.mastery_percent !== undefined && meta.mastery_percent !== null
          ? ` (${String(meta.mastery_percent)}% dikuasai)`
          : "";
      return `Override ringkasan penguasaan${mastery}${notes}`;
    }
    case "evaluation.hrd_verified": {
      const note = typeof meta.hrd_note === "string" && meta.hrd_note ? ` — “${meta.hrd_note}”` : "";
      return `Permintaan kelulusan disetujui HRD dan diteruskan ke General Manager.${note}`;
    }
    case "evaluation.reopened":
      return typeof meta.reason === "string" ? meta.reason : "Persetujuan HRD dibuka ulang.";
    case "evaluation.finalized": {
      const decision = typeof meta.decision === "string" ? DECISION_LABELS[meta.decision] ?? meta.decision : "—";
      const notes = typeof meta.notes === "string" && meta.notes ? ` — “${meta.notes}”` : "";
      return `Keputusan: ${decision}${notes}`;
    }
    case "certificate.issued":
      return typeof meta.certificate_number === "string" ? `No. ${meta.certificate_number}` : null;
    case "certificate.uploaded":
      return "Sertifikat diunggah dan diterbitkan di halaman trainee.";
    default:
      return null;
  }
}

function dotTone(action: string): string {
  if (
    action === "evaluation.finalized" ||
    action === "certificate.issued" ||
    action === "certificate.uploaded"
  ) {
    return "bg-ihg";
  }
  if (action === "evaluation.hrd_verified" || action === "journey.confirmed") return "bg-sky-500";
  if (action.startsWith("ai.")) return "bg-violet-500";
  if (action === "evaluation.reopened") return "bg-amber-500";
  if (action === "submission.reviewed") return "bg-navy";
  return "bg-slate-400";
}

export function AuditTrail({ logs, limit = 30 }: { logs: AuditLogRow[]; limit?: number }) {
  const shown = logs.slice(0, limit);
  const summaryCount = logs.length > limit ? `${limit} dari ${logs.length}` : `${logs.length}`;
  return (
    <details className="card group overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-semibold text-muted transition-colors hover:bg-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ihg/30 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <History className="h-3.5 w-3.5 shrink-0 text-navy" strokeWidth={1.9} />
          <span className="group-open:hidden">Lihat jejak audit trainee ({summaryCount} aktivitas)</span>
          <span className="hidden group-open:inline">Tutup jejak audit trainee</span>
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
          strokeWidth={2}
        />
      </summary>
      <div className="border-t border-line">
        {shown.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-muted">Belum ada aktivitas audit untuk trainee ini.</p>
        ) : (
          <ol className="px-4 py-4 sm:px-5">
            {shown.map((log, index) => {
              const detail = detailFor(log);
              const isLast = index === shown.length - 1;
              return (
                <li key={log.id} className="flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white", dotTone(log.action))} />
                    {!isLast ? <span className="my-1 w-px flex-1 bg-line" /> : null}
                  </div>
                  <div className={cn("min-w-0 flex-1", isLast ? "" : "pb-4")}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <p className="text-xs font-semibold text-navy">{ACTION_LABELS[log.action] ?? log.action}</p>
                      <time className="text-[10px] text-muted">{formatDateTime(log.created_at)}</time>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {log.actor_name ?? "Sistem"}
                      {log.actor_role ? ` · ${ROLE_LABELS[log.actor_role] ?? log.actor_role}` : ""}
                      <span className="ml-1.5 font-mono text-[10px] text-slate-400">#{log.id}</span>
                    </p>
                    {detail ? <p className="mt-1 text-[11px] leading-relaxed text-ink">{detail}</p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </details>
  );
}
