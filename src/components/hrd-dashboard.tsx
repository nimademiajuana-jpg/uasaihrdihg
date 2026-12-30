import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  History,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { HrdWorkspace } from "@/components/hrd-workspace";
import { getAuditLogs } from "@/lib/audit";
import { ACTION_LABELS, DEPARTMENT_LABELS } from "@/lib/constants";
import { cn, formatDate, percent } from "@/lib/format";
import { toManagedUsers } from "@/lib/managed-users";
import {
  getAiSummariesByProperty,
  getIssuedCertificates,
  getOpsUsersByProperty,
  getPropertyStats,
  getTraineeOverview,
} from "@/lib/queries";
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

function ProgressRing({
  value,
  display,
  sublabel,
  size = 148,
  stroke = 13,
}: {
  value: number;
  display: string;
  sublabel: string;
  size?: number;
  stroke?: number;
}) {
  const safeValue = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - safeValue / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e2e5e3" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1e6b44"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold leading-none tracking-tight text-slateink">{display}</span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#7b7f85]">{sublabel}</span>
      </div>
    </div>
  );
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
    action === "certificate.issued"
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

function approvalStatusLabel(status: string): string {
  if (status === "revision") return "Perlu revisi";
  if (status === "incomplete") return "Belum lengkap";
  if (status === "submitted") return "Menunggu tinjauan";
  if (status === "draft") return "Belum diisi";
  return status;
}

export async function HrdDashboard({
  user,
  selectedTraineeId = null,
}: {
  user: OpsSessionUser;
  selectedTraineeId?: number | null;
}) {
  const stats = await getPropertyStats(user.propertyId);
  const scoredTrainees = stats.trainees
    .filter((trainee) => trainee.aiScore !== null)
    .sort((a, b) => (b.aiScore ?? 0) - (a.aiScore ?? 0));
  const topAiTrainee = scoredTrainees[0] ?? null;

  const [recentLogs, certificates, topAiOverview, opsUsers, aiSummaries] = await Promise.all([
    getAuditLogs({ propertyId: user.propertyId, limit: 6 }),
    getIssuedCertificates(user.propertyId),
    topAiTrainee ? getTraineeOverview(topAiTrainee.id) : Promise.resolve(null),
    getOpsUsersByProperty(user.propertyId),
    getAiSummariesByProperty(user.propertyId),
  ]);

  const managedUsers = toManagedUsers(opsUsers, user.id, stats.trainees, aiSummaries);
  const latestCertificate = certificates[0] ?? null;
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

  const topScore = topAiTrainee?.aiScore ?? null;
  const masteryItems = topAiOverview?.items ?? [];
  const masteryTotal = masteryItems.length;
  const masteryApproved = masteryItems.filter(
    (item) => item.isChecked && item.approvalStatus === "approved",
  ).length;
  const masteryPercent = percent(masteryApproved, masteryTotal);
  const masteryRemaining = Math.max(0, masteryTotal - masteryApproved);
  const remainingMasteryItems = masteryItems.filter(
    (item) => !(item.isChecked && item.approvalStatus === "approved"),
  );
  const masteryAreaMap = new Map<string, { label: string; total: number; approved: number }>();
  for (const item of masteryItems) {
    const label =
      item.scope === "onboarding"
        ? "Onboarding Umum"
        : item.division ?? DEPARTMENT_LABELS[item.department ?? ""] ?? item.department ?? "Umum";
    const area = masteryAreaMap.get(label) ?? { label, total: 0, approved: 0 };
    area.total += 1;
    if (item.isChecked && item.approvalStatus === "approved") area.approved += 1;
    masteryAreaMap.set(label, area);
  }
  const masteredAreas = Array.from(masteryAreaMap.values()).filter((area) => area.approved > 0);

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

      <HrdWorkspace accounts={managedUsers} initialFocusAccountId={selectedTraineeId} />

      <div className="mt-5 grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
        <section className={cn(CARD_CLASS, "flex flex-col p-5")}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f1eb] text-slateink">
                <Sparkles className="h-4 w-4" strokeWidth={1.9} />
              </span>
              <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">AI Auto-Summary</h2>
            </div>
            <Link
              href={topAiTrainee ? `/evaluations/${topAiTrainee.id}` : "#kelola-akun"}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
            >
              Lihat Detail
              <ArrowRight className="h-3 w-3" strokeWidth={2} />
            </Link>
          </div>

          {topAiTrainee && topScore !== null ? (
            <>
              <div className="mt-4 flex items-center gap-4">
                <ProgressRing
                  value={masteryPercent}
                  display={`${masteryPercent}%`}
                  sublabel="Dikuasai"
                  size={82}
                  stroke={8}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slateink">{topAiTrainee.fullName}</p>
                  <p className="mt-0.5 text-[11px] text-[#7b7f85]">
                    {DEPARTMENT_LABELS[topAiTrainee.department] ?? topAiTrainee.department} ·{" "}
                    <span className="font-semibold text-[#5b6264]">
                      {masteryApproved}/{masteryTotal} item disetujui
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-forest-soft/70 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-forest">Sudah dikuasai</p>
                  <p className="mt-1 text-lg font-semibold leading-none tracking-tight text-slateink">{masteryPercent}%</p>
                  <p className="mt-1 text-[10px] text-[#5b6264]">
                    {masteryApproved}/{masteryTotal} item disetujui
                  </p>
                </div>
                <div
                  className={cn(
                    "rounded-xl px-3 py-2",
                    masteryRemaining > 0 ? "bg-amber-50" : "bg-[#f7f6f2]",
                  )}
                >
                  <p
                    className={cn(
                      "text-[10px] font-semibold uppercase tracking-wider",
                      masteryRemaining > 0 ? "text-amber-700" : "text-[#7b7f85]",
                    )}
                  >
                    Belum dikuasai
                  </p>
                  <p className="mt-1 text-lg font-semibold leading-none tracking-tight text-slateink">
                    {Math.max(0, 100 - masteryPercent)}%
                  </p>
                  <p className="mt-1 text-[10px] text-[#5b6264]">
                    {masteryRemaining}/{masteryTotal} item tersisa
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-forest">
                    Area yang sudah dikuasai
                  </p>
                  {masteredAreas.length > 0 ? (
                    <>
                      <ul className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
                        {masteredAreas.slice(0, 8).map((area) => (
                          <li
                            key={area.label}
                            title={area.label}
                            className="flex items-center gap-1.5 text-[11px] leading-snug text-[#4b5563]"
                          >
                            <CheckCircle2 className="h-3 w-3 shrink-0 text-forest" strokeWidth={2} />
                            <span className="min-w-0 flex-1 truncate">{area.label}</span>
                            <span className="shrink-0 font-semibold text-[#5b6264]">
                              {area.approved}/{area.total}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {masteredAreas.length > 8 ? (
                        <p className="mt-1 text-[10px] text-[#8a8d95]">
                          +{masteredAreas.length - 8} area lain
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="mt-1.5 text-[11px] leading-snug text-[#7b7f85]">
                      Belum ada area yang dikuasai.
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                    Yang belum dikuasai
                  </p>
                  {remainingMasteryItems.length > 0 ? (
                    <>
                      <ul className="mt-1.5 space-y-1.5">
                        {remainingMasteryItems.slice(0, 3).map((item) => (
                          <li
                            key={item.moduleId}
                            className="flex items-start gap-1.5 text-[11px] leading-snug text-[#4b5563]"
                          >
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" strokeWidth={2} />
                            <span className="min-w-0 flex-1">{item.title}</span>
                            <span className="shrink-0 text-[10px] font-semibold text-amber-700">
                              {approvalStatusLabel(item.approvalStatus)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {remainingMasteryItems.length > 3 ? (
                        <p className="mt-1 pl-[18px] text-[10px] text-[#8a8d95]">
                          +{remainingMasteryItems.length - 3} item lain
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-[#7b7f85]">
                      <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-forest" strokeWidth={2} />
                      Semua item sudah dicentang dan disetujui HRD.
                    </p>
                  )}
                </div>
              </div>

              <p className="mt-auto border-t border-[#e4e0d8] pt-3 text-[11px] text-[#7b7f85]">
                Rata-rata penguasaan{" "}
                <strong className="font-semibold text-slateink">
                  {stats.avgReadiness !== null ? `${stats.avgReadiness}%` : "—"}
                </strong>{" "}
                · {scoredTrainees.length} dari {stats.totalTrainees} trainee sudah diringkas AI.
              </p>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-soft text-forest">
                <Sparkles className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <p className="mt-3 text-sm font-semibold text-slateink">Belum ada AI Auto-Summary</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#7b7f85]">
                Konfirmasi paket trainee melalui Ruang Tinjauan, lalu buat ringkasan di halaman evaluasi.
              </p>
            </div>
          )}
        </section>

        <section className={cn(CARD_CLASS, "flex flex-col p-5")}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-soft text-forest">
                <Award className="h-4 w-4" strokeWidth={1.9} />
              </span>
              <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">E-Sertifikat</h2>
            </div>
            <Link href="/hr/certificates" className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline">
              Kelola
              <ArrowRight className="h-3 w-3" strokeWidth={2} />
            </Link>
          </div>

          {latestCertificate ? (
            <>
              <Link
                href={`/certificates/${latestCertificate.id}`}
                className="mt-4 block overflow-hidden rounded-xl border border-[#e4e0d8] bg-[#f7f6f2]/40 shadow-sm transition-shadow hover:shadow-md"
                style={{ aspectRatio: "297 / 210" }}
                aria-label={`Lihat e-sertifikat ${latestCertificate.trainee_name ?? "trainee"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/certificates/${latestCertificate.id}/image`}
                  alt={`E-sertifikat ${latestCertificate.trainee_name ?? "trainee"}`}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </Link>
              <div className="mt-3 min-w-0">
                <p className="truncate text-sm font-semibold text-slateink">{latestCertificate.trainee_name}</p>
                <p className="mt-0.5 truncate text-[11px] text-[#7b7f85]">
                  {latestCertificate.trainee_department ?? "—"} · {latestCertificate.certificate_number}
                </p>
                <p className="mt-0.5 text-[11px] text-[#7b7f85]">
                  Diterbitkan {formatDate(latestCertificate.issued_at)}
                </p>
              </div>
              <Link
                href={`/certificates/${latestCertificate.id}`}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-soft px-4 py-2 text-xs font-semibold text-forest transition-colors hover:bg-[#d3eadc]"
              >
                <Download className="h-4 w-4" strokeWidth={1.8} />
                Lihat / Unduh Sertifikat
              </Link>
              {certificates.length > 1 ? (
                <p className="mt-2 text-center text-[11px] text-[#7b7f85]">
                  {certificates.length} sertifikat telah diterbitkan
                </p>
              ) : null}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-soft text-forest">
                <Award className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <p className="mt-3 text-sm font-semibold text-slateink">Belum ada sertifikat terbit</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#7b7f85]">
                E-sertifikat terbit otomatis setelah keputusan final General Manager disimpan.
              </p>
            </div>
          )}
        </section>

        <section className={cn(CARD_CLASS, "flex flex-col p-5 md:col-span-2 xl:col-span-1")}>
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
            <ol className="mt-4">
              {recentLogs.slice(0, 4).map((log, index, list) => {
                const actorName = log.actor_name ?? "Sistem";
                const traineeName = activityTraineeName(log, traineeById);
                const showTrainee = traineeName !== null && traineeName !== actorName;
                return (
                  <li key={log.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < list.length - 1 ? (
                      <span
                        className="absolute left-[5px] top-3 h-full w-px bg-[#e4e0d8]"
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
      </div>

    </div>
  );
}
