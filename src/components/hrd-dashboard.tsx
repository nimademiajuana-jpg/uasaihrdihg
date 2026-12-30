import { ArrowRight, History } from "lucide-react";
import { HrdWorkspace } from "@/components/hrd-workspace";
import { getAuditLogs } from "@/lib/audit";
import { ACTION_LABELS } from "@/lib/constants";
import { cn, formatDate } from "@/lib/format";
import { toManagedUsers } from "@/lib/managed-users";
import { getOpsUsersByProperty, getPropertyStats } from "@/lib/queries";
import type { OpsSessionUser, TraineeSummary } from "@/lib/types";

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

export async function HrdDashboard({
  user,
  selectedTraineeId = null,
}: {
  user: OpsSessionUser;
  selectedTraineeId?: number | null;
}) {
  const stats = await getPropertyStats(user.propertyId);
  const [recentLogs, opsUsers] = await Promise.all([
    getAuditLogs({ propertyId: user.propertyId, limit: 6 }),
    getOpsUsersByProperty(user.propertyId),
  ]);

  const managedUsers = toManagedUsers(opsUsers, user.id, stats.trainees);
  const traineeById = new Map(stats.trainees.map((trainee) => [trainee.id, trainee]));

  const hourValue = Number(
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  const hour = hourValue % 24;
  const greeting =
    hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
  const firstName = user.fullName.trim().split(/\s+/)[0] ?? user.fullName;
  const periodLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Makassar",
  }).format(new Date());

  return (
    <div>
      <header className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.01em] text-slateink sm:text-[32px]">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#7b7f85]">
            Pantau, tinjau, dan selesaikan Learning Journey trainee di {user.property.hotel_name}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:mt-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#e4e0d8] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#5b6264]">
            <span className="h-2 w-2 rounded-full bg-forest" aria-hidden="true" />
            {periodLabel}
          </span>
          <a
            href="#kelola-akun"
            className="inline-flex items-center gap-1.5 rounded-full bg-forest-soft px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-[#d3eadc]"
          >
            Kelola Akun
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </a>
        </div>
      </header>

      <HrdWorkspace accounts={managedUsers} initialFocusAccountId={selectedTraineeId}>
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
      </HrdWorkspace>
    </div>
  );
}
