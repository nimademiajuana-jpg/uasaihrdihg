import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GraduationCap,
  History,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { HrUserForm } from "@/components/hr-user-form";
import {
  DecisionBadge,
  InitialsAvatar,
  MiniProgress,
  StatusPill,
} from "@/components/ui";
import { UsersTable } from "@/components/users-table";
import { getAuditLogs } from "@/lib/audit";
import { ACTION_LABELS, DEPARTMENT_LABELS } from "@/lib/constants";
import { cn, formatDate, percent } from "@/lib/format";
import { toManagedUsers } from "@/lib/managed-users";
import {
  getIssuedCertificates,
  getOpsUsersByProperty,
  getPropertyStats,
  getTraineeOverview,
} from "@/lib/queries";
import type { OpsSessionUser, TraineeSummary } from "@/lib/types";

const CARD_CLASS =
  "rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]";

interface QueueItem {
  trainee: TraineeSummary;
  label: string;
  tone: "neutral" | "success" | "warning" | "danger" | "info";
  href: string;
  priority: number;
}

interface ProgressStage {
  label: string;
  value: number;
  total: number;
  hint: string;
  color: string;
}

function parseRecord(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function buildQueue(trainees: TraineeSummary[]): QueueItem[] {
  const items: QueueItem[] = [];
  for (const trainee of trainees) {
    if (trainee.gmApprovedAt) continue;
    if (trainee.confirmationAt && !trainee.hrdVerifiedAt) {
      items.push({
        trainee,
        label: "Siap Verifikasi",
        tone: "warning",
        href: `/evaluations/${trainee.id}`,
        priority: 0,
      });
    } else if (!trainee.confirmationAt) {
      const hasReviewWork =
        trainee.pending > 0 || trainee.revision > 0 || trainee.incomplete > 0;
      if (hasReviewWork) {
        items.push({
          trainee,
          label: "Perlu Tinjauan",
          tone: "warning",
          href: `/reviews?trainee=${trainee.id}`,
          priority: 1,
        });
      } else if (trainee.approved > 0) {
        items.push({
          trainee,
          label: "Siap Dikonfirmasi",
          tone: "info",
          href: `/reviews?trainee=${trainee.id}`,
          priority: 2,
        });
      } else {
        items.push({
          trainee,
          label: "Belum Ada Progres",
          tone: "neutral",
          href: `/reviews?trainee=${trainee.id}`,
          priority: 4,
        });
      }
    } else if (trainee.hrdVerifiedAt) {
      items.push({
        trainee,
        label: "Menunggu GM",
        tone: "info",
        href: `/evaluations/${trainee.id}`,
        priority: 3,
      });
    }
  }
  return items.sort(
    (a, b) =>
      a.priority - b.priority ||
      a.trainee.fullName.localeCompare(b.trainee.fullName, "id"),
  );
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

function StatTile({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: number | string;
  hint: string;
  icon: ReactNode;
  tone: "green" | "amber" | "navy" | "blue";
}) {
  const toneClass = {
    green: "bg-forest-soft text-forest",
    amber: "bg-amber-50 text-amber-600",
    navy: "bg-[#f4f1eb] text-slateink",
    blue: "bg-sky-50 text-sky-700",
  }[tone];
  return (
    <div className={cn(CARD_CLASS, "flex items-start gap-3.5 p-4 sm:p-5")}>
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", toneClass)}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[28px] font-bold leading-none tracking-tight text-slateink">{value}</p>
        <p className="mt-1.5 text-xs font-semibold text-[#4b5563]">{label}</p>
        <p className="mt-0.5 text-[11px] leading-snug text-[#7b7f85]">{hint}</p>
      </div>
    </div>
  );
}

function TahapBadge({ trainee }: { trainee: TraineeSummary }) {
  if (trainee.gmApprovedAt) {
    return (
      <div className="space-y-1">
        <DecisionBadge decision={trainee.decision} />
        <p className="text-[11px] text-[#7b7f85]">{formatDate(trainee.gmApprovedAt)}</p>
      </div>
    );
  }
  if (trainee.hrdVerifiedAt) return <StatusPill tone="info">Menunggu keputusan GM</StatusPill>;
  if (trainee.confirmationAt) return <StatusPill tone="warning">Menunggu verifikasi HRD</StatusPill>;
  return <StatusPill tone="neutral">Belum dikonfirmasi</StatusPill>;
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

export async function HrdDashboard({ user }: { user: OpsSessionUser }) {
  const stats = await getPropertyStats(user.propertyId);
  const scoredTrainees = stats.trainees
    .filter((trainee) => trainee.aiScore !== null)
    .sort((a, b) => (b.aiScore ?? 0) - (a.aiScore ?? 0));
  const topAiTrainee = scoredTrainees[0] ?? null;

  const [recentLogs, certificates, topAiOverview, opsUsers] = await Promise.all([
    getAuditLogs({ propertyId: user.propertyId, limit: 6 }),
    getIssuedCertificates(user.propertyId),
    topAiTrainee ? getTraineeOverview(topAiTrainee.id) : Promise.resolve(null),
    getOpsUsersByProperty(user.propertyId),
  ]);

  const managedUsers = toManagedUsers(opsUsers, user.id);
  const managedActive = managedUsers.filter((entry) => entry.isActive).length;
  const managedLocked = managedUsers.filter((entry) => entry.mustChangePin).length;

  const totalItems = stats.trainees.reduce((sum, trainee) => sum + trainee.total, 0);
  const filledItems = stats.trainees.reduce((sum, trainee) => sum + trainee.filled, 0);
  const approvedItems = stats.trainees.reduce((sum, trainee) => sum + trainee.approved, 0);
  const verifiedCount = stats.trainees.filter((trainee) => trainee.hrdVerifiedAt !== null).length;
  const completion = percent(filledItems, totalItems);
  const approvalRate = percent(approvedItems, totalItems);
  const confirmationRate = percent(stats.confirmed, stats.totalTrainees);
  const verificationRate = percent(verifiedCount, stats.totalTrainees);
  const finalRate = percent(stats.finalized, stats.totalTrainees);

  const stages: ProgressStage[] = [
    {
      label: "Checklist terisi",
      value: filledItems,
      total: totalItems,
      hint: `${completion}%`,
      color: "#1e6b44",
    },
    {
      label: "Disetujui HRD",
      value: approvedItems,
      total: totalItems,
      hint: `${approvalRate}%`,
      color: "#4c8a6d",
    },
    {
      label: "Paket dikonfirmasi",
      value: stats.confirmed,
      total: stats.totalTrainees,
      hint: `${stats.confirmed}/${stats.totalTrainees} · ${confirmationRate}%`,
      color: "#c7a35a",
    },
    {
      label: "Diverifikasi HRD",
      value: verifiedCount,
      total: stats.totalTrainees,
      hint: `${verifiedCount}/${stats.totalTrainees} · ${verificationRate}%`,
      color: "#d68b3a",
    },
    {
      label: "Keputusan final GM",
      value: stats.finalized,
      total: stats.totalTrainees,
      hint: `${stats.finalized}/${stats.totalTrainees} · ${finalRate}%`,
      color: "#6d7fa3",
    },
  ];

  const queue = buildQueue(stats.trainees);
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
          <Link
            href="/reviews"
            className="inline-flex items-center gap-1.5 rounded-full bg-forest-soft px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-[#d3eadc]"
          >
            Ruang Tinjauan
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </Link>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total Trainee Aktif"
          value={stats.totalTrainees}
          hint={`${stats.confirmed} terkonfirmasi · ${stats.partialConfirmed} parsial`}
          icon={<Users className="h-5 w-5" strokeWidth={1.8} />}
          tone="green"
        />
        <StatTile
          label="Completion Rate"
          value={`${completion}%`}
          hint={`${filledItems}/${totalItems} item checklist terisi`}
          icon={<GraduationCap className="h-5 w-5" strokeWidth={1.8} />}
          tone="navy"
        />
        <StatTile
          label="Siap Diverifikasi HRD"
          value={stats.pendingHrd}
          hint={`${stats.pendingGm} paket menunggu keputusan GM`}
          icon={<UserCheck className="h-5 w-5" strokeWidth={1.8} />}
          tone={stats.pendingHrd > 0 ? "amber" : "green"}
        />
        <StatTile
          label="E-Sertifikat Terbit"
          value={stats.certificates}
          hint={`${stats.finalized} keputusan final · ${stats.certificates} sertifikat`}
          icon={<Award className="h-5 w-5" strokeWidth={1.8} />}
          tone="green"
        />
      </div>

      <div className="mt-5 grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,1fr)]">
        <section className={cn(CARD_CLASS, "flex flex-col overflow-hidden")}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-4 pt-5">
            <div>
              <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">Progres Learning Journey</h2>
              <p className="mt-0.5 text-xs text-[#7b7f85]">Ringkasan seluruh trainee aktif properti.</p>
            </div>
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#7b7f85] ring-1 ring-inset ring-[#e4e0d8]">
              Semua Departemen
            </span>
          </div>

          <div className="grid flex-1 gap-6 px-5 pb-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center">
            <div className="flex flex-col items-center">
              <ProgressRing value={completion} display={`${completion}%`} sublabel="Terisi" />
              <p className="mt-2 text-center text-xs font-semibold text-slateink">Progres Keseluruhan</p>
            </div>
            <div className="space-y-3.5">
              {stages.map((stage) => (
                <div key={stage.label}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-center gap-2 font-medium text-[#4b5563]">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: stage.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{stage.label}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-slateink">{stage.hint}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#edf0eb]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, percent(stage.value, stage.total)))}%`,
                        backgroundColor: stage.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#e4e0d8] px-5 py-3.5 text-[11px] text-[#7b7f85]">
            <span>
              <strong className="font-semibold text-slateink">{stats.revisionItems}</strong> item perlu revisi
            </span>
            <span>
              <strong className="font-semibold text-slateink">{stats.incompleteItems}</strong> item belum lengkap
            </span>
            {stats.byDepartment.map((department) => (
              <span
                key={department.department}
                className="rounded-full bg-[#f7f6f2] px-2.5 py-0.5 font-semibold text-slateink ring-1 ring-inset ring-[#e4e0d8]"
              >
                {DEPARTMENT_LABELS[department.department] ?? department.department} · {department.total}
              </span>
            ))}
          </div>
        </section>

        <section className={cn(CARD_CLASS, "flex flex-col overflow-hidden")}>
          <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5">
            <div>
              <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">Ruang Tinjauan</h2>
              <p className="mt-0.5 text-xs text-[#7b7f85]">Ringkasan prioritas review dan verifikasi HRD.</p>
            </div>
            <Link href="/reviews" className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline">
              Lihat Semua
              <ArrowRight className="h-3 w-3" strokeWidth={2} />
            </Link>
          </div>

          {queue.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-soft text-forest">
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <p className="mt-3 text-sm font-semibold text-slateink">Semua trainee sudah diproses</p>
              <p className="mt-1 text-xs text-[#7b7f85]">Tidak ada antrean tinjauan atau verifikasi saat ini.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#ece8e1]">
              {queue.slice(0, 5).map((item) => (
                <li key={item.trainee.id}>
                  <Link
                    href={item.href}
                    className="group flex items-center justify-between gap-2.5 px-5 py-3 transition-colors hover:bg-[#f7f6f2]/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <InitialsAvatar
                        name={item.trainee.fullName}
                        photoUrl={item.trainee.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slateink">{item.trainee.fullName}</p>
                        <p className="mt-0.5 truncate text-[11px] text-[#7b7f85]">
                          {DEPARTMENT_LABELS[item.trainee.department] ?? item.trainee.department} ·{" "}
                          {item.trainee.cohort ?? "—"}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusPill tone={item.tone} className="px-2 py-0.5">
                        {item.label}
                      </StatusPill>
                      <ArrowRight
                        className="h-3.5 w-3.5 text-[#a3a6aa] transition-transform group-hover:translate-x-0.5 group-hover:text-forest"
                        strokeWidth={2}
                      />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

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
              href={topAiTrainee ? `/evaluations/${topAiTrainee.id}` : "/reviews"}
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

      <section className="mt-8" aria-labelledby="kelola-akun-title">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-forest">Manajemen Akun</p>
            <h2 id="kelola-akun-title" className="mt-0.5 text-[20px] font-semibold tracking-[-0.01em] text-slateink sm:text-[22px]">
              Kelola Akun
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#7b7f85]">
              Tambah akun operasional, lihat nama dan kredensialnya, lalu klik salah satu akun untuk reset PIN,
              nonaktifkan/aktifkan, atau menghapus.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-forest-soft px-2.5 py-1 text-forest">
              {managedActive} aktif
            </span>
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]">
              {managedUsers.length - managedActive} nonaktif
            </span>
            {managedLocked > 0 ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700 ring-1 ring-inset ring-amber-200">
                {managedLocked} wajib ganti PIN
              </span>
            ) : null}
          </div>
        </div>
        <HrUserForm />
        <UsersTable users={managedUsers} />
      </section>

      <section className={cn(CARD_CLASS, "mt-5 overflow-hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e0d8] px-5 py-4">
          <div>
            <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">Rekap Seluruh Trainee</h2>
            <p className="mt-0.5 text-xs text-[#7b7f85]">
              {stats.revisionItems} item revisi · {stats.incompleteItems} item belum lengkap di seluruh properti.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a href="/api/export?type=recap" download className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest hover:underline">
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.8} />
              Ekspor Rekap
            </a>
            <a href="/api/export?type=audit" download className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest hover:underline">
              <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
              Ekspor Audit
            </a>
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#7b7f85] ring-1 ring-inset ring-[#e4e0d8]">
              {stats.trainees.length} trainee
            </span>
          </div>
        </div>

        {stats.trainees.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[#7b7f85]">Belum ada trainee aktif di properti ini.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[860px]">
              <thead>
                <tr>
                  <th>Trainee</th>
                  <th>Departemen</th>
                  <th>Progres Item</th>
                  <th>AI Auto-Summary</th>
                  <th>Tahap Akhir</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {stats.trainees.map((trainee) => (
                  <tr key={trainee.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="whitespace-nowrap text-sm font-semibold text-slateink">{trainee.fullName}</p>
                          <p className="font-mono text-[11px] text-[#7b7f85]">{trainee.username}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="whitespace-nowrap text-xs font-semibold text-[#4b5563]">{trainee.department}</p>
                      <p className="text-[11px] text-[#7b7f85]">{trainee.cohort ?? "—"}</p>
                    </td>
                    <td>
                      <MiniProgress filled={trainee.filled} approved={trainee.approved} total={trainee.total} compact />
                    </td>
                    <td>
                      {trainee.aiScore !== null ? (
                        <div className="space-y-1">
                          <p className="flex items-center gap-1.5 text-sm font-bold text-slateink">
                            <Sparkles className="h-3.5 w-3.5 text-forest" strokeWidth={1.9} />
                            {trainee.aiScore}
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7b7f85]">%</span>
                          </p>
                          <p className="text-[11px] text-[#7b7f85]">
                            {trainee.approved}/{trainee.total} item disetujui
                          </p>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#7b7f85]">Belum ada</span>
                      )}
                    </td>
                    <td>
                      <TahapBadge trainee={trainee} />
                    </td>
                    <td className="text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <Link
                          href={`/evaluations/${trainee.id}`}
                          className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[#d9d4cb] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#414854] transition-colors hover:bg-[#f7f6f2]"
                        >
                          {!trainee.gmApprovedAt && trainee.confirmationAt && !trainee.hrdVerifiedAt
                            ? "Verifikasi"
                            : "Lihat Evaluasi"}
                        </Link>
                        {trainee.certificateId ? (
                          <Link
                            href={`/certificates/${trainee.certificateId}`}
                            className="text-[11px] font-semibold text-forest hover:underline"
                          >
                            Lihat sertifikat
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
