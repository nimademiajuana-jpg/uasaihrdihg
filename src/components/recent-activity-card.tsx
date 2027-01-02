import { History } from "lucide-react";
import { getAuditLogs } from "@/lib/audit";
import { ACTION_LABELS } from "@/lib/constants";
import { cn, formatDate } from "@/lib/format";
import type { TraineeSummary } from "@/lib/types";

const CARD_CLASS =
  "rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]";

function parseRecord(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function activityTraineeName(
  log: { target_type: string | null; target_id: number | null; metadata_json: string },
  traineeById: Map<number, TraineeSummary>,
): string | null {
  const metadata = parseRecord(log.metadata_json);
  const metaTraineeId = typeof metadata.trainee_id === "number" ? metadata.trainee_id : null;
  const targetTypes = new Set(["user", "trainee", "final_decision", "ai_summary", "certificate"]);
  const targetTraineeId =
    metaTraineeId ??
    (targetTypes.has(log.target_type ?? "") ? log.target_id : null);
  if (targetTraineeId === null) return null;
  return traineeById.get(targetTraineeId)?.fullName ?? null;
}

function activityDotClass(action: string): string {
  if (action === "auth.login_failed") return "bg-red-500";
  if (
    action === "evaluation.finalized" ||
    action === "evaluation.hrd_verified" ||
    action === "certificate.issued" ||
    action === "certificate.uploaded"
  ) {
    return "bg-forest";
  }
  if (
    action === "submission.reviewed" ||
    action === "journey.confirmed" ||
    action === "ai.generated"
  ) {
    return "bg-amber-500";
  }
  return "bg-slate-300";
}

export async function RecentActivityCard({
  propertyId,
  trainees,
}: {
  propertyId: number;
  trainees: TraineeSummary[];
}) {
  const recentLogs = await getAuditLogs({ propertyId, limit: 6 });
  const traineeById = new Map(trainees.map((trainee) => [trainee.id, trainee]));

  return (
    <section className={cn(CARD_CLASS, "mt-5 p-5")}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f1eb] text-slateink">
            <History className="h-4 w-4" strokeWidth={1.9} />
          </span>
          <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">Aktivitas Terbaru</h2>
        </div>
        <a
          href="/api/export?type=audit"
          download
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
        >
          Ekspor Audit
        </a>
      </div>

      {recentLogs.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-8 text-center text-xs text-[#7b7f85]">
          Belum ada aktivitas tercatat.
        </div>
      ) : (
        <ol className="mt-4 grid gap-x-8 gap-y-4 lg:grid-cols-2">
          {recentLogs.slice(0, 4).map((log, index, list) => {
            const actorName = log.actor_name ?? "Sistem";
            const traineeName = activityTraineeName(log, traineeById);
            const showTrainee = traineeName !== null && traineeName !== actorName;
            return (
              <li key={log.id} className="relative flex gap-3">
                {index < list.length - 1 ? (
                  <span
                    className="absolute left-[5px] top-3 hidden h-full w-px bg-[#e4e0d8] lg:block"
                    aria-hidden="true"
                  />
                ) : null}
                <span
                  className={cn(
                    "relative mt-1 h-[11px] w-[11px] shrink-0 rounded-full ring-4 ring-white",
                    activityDotClass(log.action),
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold leading-snug text-slateink">
                    {ACTION_LABELS[log.action] ?? log.action}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#7b7f85]">
                    {actorName}
                    {showTrainee ? ` · ${traineeName}` : ""}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#a3a6aa]">{formatDate(log.created_at)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
