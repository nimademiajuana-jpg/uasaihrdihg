import {
  ArrowRight,
  Award,
  ChevronDown,
  ClipboardList,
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
import { HrdAccountManager, type ManagedAccount } from "@/components/hrd-account-manager";
import { ReviewWorkspace } from "@/components/review-workspace";
import {
  DecisionBadge,
  InitialsAvatar,
  MiniProgress,
  StatusPill,
} from "@/components/ui";
import { getAuditLogs } from "@/lib/audit";
import { ACTION_LABELS, DEPARTMENT_LABELS } from "@/lib/constants";
import { cn, formatDate, percent } from "@/lib/format";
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
          href: `/dashboard?tinjau=${trainee.id}#ruang-tinjauan`,
          priority: 1,
        });
      } else if (trainee.approved > 0) {
        items.push({
          trainee,
          label: "Siap Dikonfirmasi",
          tone: "info",
          href: `/dashboard?tinjau=${trainee.id}#ruang-tinjauan`,
          priority: 2,
        });
      } else {
        items.push({
          trainee,
          label: "Belum Ada Progres",
          tone: "neutral",
          href: `/dashboard?tinjau=${trainee.id}#ruang-tinjauan`,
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

  const selectedTrainee =
    selectedTraineeId !== null
      ? stats.trainees.find((trainee) => trainee.id === selectedTraineeId) ?? null
      : stats.trainees[0] ?? null;

  const [recentLogs, certificates, topAiOverview, accountRows, selectedOverview] = await Promise.all([
    getAuditLogs({ propertyId: user.propertyId, limit: 6 }),
    getIssuedCertificates(user.propertyId),
    topAiTrainee ? getTraineeOverview(topAiTrainee.id) : Promise.resolve(null),
    getOpsUsersByProperty(user.propertyId),
    selectedTrainee ? getTraineeOverview(selectedTrainee.id) : Promise.resolve(null),
  ]);

  const accounts: ManagedAccount[] = accountRows.map((row) => {
    const isAnchor = row.is_anchor_hrd === 1;
    const isSelf = row.id === user.id;
    const protectedNote = isSelf
      ? "Akun Anda sendiri — gunakan Pengaturan PIN untuk mengganti PIN."
      : isAnchor
        ? "HRD Manager paten tidak dapat dihapus. PIN dapat direset atau akun dinonaktifkan."
        : null;
    return {
      id: row.id,
      fullName: row.full_name,
      username: row.username,
      email: row.email,
      role: row.role,
      department: row.department,
      cohort: row.cohort,
      photoUrl: row.photo_url,
      isAnchorHrd: isAnchor,
      isActive: row.is_active === 1,
      mustChangePin: row.must_change_pin === 1,
      lastActivityAt: row.last_activity_at ?? null,
      canReset: !isSelf,
      canToggleActive: !isSelf,
      canDelete: !isAnchor && !isSelf,
      protectedNote,
    };
  });

  const totalItems = stats.trainees.reduce((sum, trainee) => sum + trainee.total, 0);
  const filledItems = stats.trainees.reduce((sum, trainee) => sum + trainee.filled, 0);
  const completion = percent(filledItems, totalItems);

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

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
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
          <a href="#ruang-tinjauan" className="inline-flex items-center gap-1.5 rounded-full bg-forest-soft px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-[#d3eadc]">
            Ruang Tinjauan
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
          </a>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Total Trainee Aktif" value={stats.totalTrainees} hint={`${stats.confirmed} terkonfirmasi · ${stats.partialConfirmed} parsial`} icon={<Users className="h-5 w-5" strokeWidth={1.8} />} tone="green" />
        <StatTile label="Completion Rate" value={`${completion}%`} hint={`${filledItems}/${totalItems} item checklist terisi`} icon={<GraduationCap className="h-5 w-5" strokeWidth={1.8} />} tone="navy" />
        <StatTile label="Siap Diverifikasi HRD" value={stats.pendingHrd} hint={`${stats.pendingGm} paket menunggu keputusan GM`} icon={<UserCheck className="h-5 w-5" strokeWidth={1.8} />} tone={stats.pendingHrd > 0 ? "amber" : "green"} />
        <StatTile label="E-Sertifikat Terbit" value={stats.certificates} hint={`${stats.finalized} keputusan final · ${stats.certificates} sertifikat`} icon={<Award className="h-5 w-5" strokeWidth={1.8} />} tone="green" />
      </div>

      <section id="ruang-tinjauan" className={cn(CARD_CLASS, "overflow-hidden scroll-mt-24")}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e0d8] px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7b7f85]">Tinjauan</p>
            <h2 className="mt-1 flex items-center gap-2 text-[18px] font-semibold text-slateink">
              <ClipboardList className="h-5 w-5 text-forest" strokeWidth={1.8} />
              Ruang Tinjauan
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#7b7f85]">Pilih trainee untuk meninjau checklist langsung di dashboard.</p>
          </div>
          <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#7b7f85] ring-1 ring-inset ring-[#e4e0d8]">{queue.length} antrean</span>
        </div>
        <div className="grid gap-0 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="border-b border-[#e4e0d8] lg:border-b-0 lg:border-r">
            <div className="px-4 py-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-[#7b7f85]">Daftar Trainee</p></div>
            {stats.trainees.length === 0 ? (
              <div className="px-4 pb-6 text-sm text-[#7b7f85]">Belum ada trainee aktif.</div>
            ) : (
              <ul className="max-h-[420px] overflow-y-auto divide-y divide-[#ece8e1]">
                {stats.trainees.map((trainee) => {
                  const active = trainee.id === selectedTrainee?.id;
                  const queueItem = queue.find((q) => q.trainee.id === trainee.id);
                  return (
                    <li key={trainee.id}>
                      <Link href={`/dashboard?tinjau=${trainee.id}#ruang-tinjauan`} className={cn("block px-4 py-3 transition-colors hover:bg-[#f7f6f2]/80", active && "bg-forest-soft/40")}>
                        <div className="flex items-start gap-3">
                          <InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className={cn("truncate text-sm font-semibold", active ? "text-forest" : "text-slateink")}>{trainee.fullName}</p>
                              {queueItem ? (
                                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold", queueItem.tone === "warning" ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200" : queueItem.tone === "info" ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200" : "bg-slate-100 text-slate-600 ring-1 ring-slate-200")}>{queueItem.label}</span>
                              ) : (
                                <span className="shrink-0 rounded-full bg-forest-soft px-2 py-0.5 text-[10px] font-semibold text-forest ring-1 ring-forest/10">Final</span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-[#7b7f85]">{DEPARTMENT_LABELS[trainee.department] ?? trainee.department} · {trainee.cohort ?? "—"}</p>
                            <div className="mt-2"><MiniProgress filled={trainee.filled} approved={trainee.approved} total={trainee.total} compact /></div>
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="min-w-0 p-4 sm:p-5">
            {selectedTrainee && selectedOverview ? (
              <ReviewWorkspace
                key={selectedOverview.trainee.id}
                trainee={{ id: selectedOverview.trainee.id, fullName: selectedOverview.trainee.fullName, username: selectedOverview.trainee.username, department: selectedOverview.trainee.department, cohort: selectedOverview.trainee.cohort, photoUrl: selectedOverview.trainee.photoUrl }}
                initialItems={selectedOverview.items}
                confirmation={selectedOverview.latestConfirmation}
                hrdVerifiedAt={selectedOverview.finalDecision?.hrd_approved_at ?? null}
                finalized={selectedOverview.finalized}
                canReview={true}
                roleLabel="HRD Manager"
              />
            ) : (
              <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#ddd8cf] bg-[#faf9f6] px-6 py-10 text-center">
                <ClipboardList className="h-8 w-8 text-[#a3a6aa]" strokeWidth={1.5} />
                <p className="mt-3 text-sm font-semibold text-slateink">Pilih trainee untuk ditinjau</p>
                <p className="mt-1 text-xs text-[#7b7f85]">Daftar trainee ada di panel kiri.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <HrdAccountManager users={accounts} />

      <details className={cn(CARD_CLASS, "group overflow-hidden")} id="rincian-data">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7b7f85]">Rincian Data</p>
            <h2 className="mt-1 text-[18px] font-semibold text-slateink">Rekap Seluruh Trainee</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#7b7f85]">{stats.revisionItems} item revisi · {stats.incompleteItems} item belum lengkap. Klik untuk buka/tutup rincian.</p>
          </div>
          <div className="flex items-center gap-3">
            <a href="/api/export?type=recap" download className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest hover:underline" onClick={(e) => e.stopPropagation()}><FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.8} />Ekspor Rekap</a>
            <a href="/api/export?type=audit" download className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest hover:underline" onClick={(e) => e.stopPropagation()}><Download className="h-3.5 w-3.5" strokeWidth={1.8} />Ekspor Audit</a>
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#7b7f85] ring-1 ring-inset ring-[#e4e0d8]">{stats.trainees.length} trainee</span>
            <ChevronDown className="h-4 w-4 text-[#7b7f85] transition-transform group-open:rotate-180" strokeWidth={1.8} />
          </div>
        </summary>
        {stats.trainees.length === 0 ? (
          <div className="border-t border-[#e4e0d8] px-5 py-10 text-center text-sm text-[#7b7f85]">Belum ada trainee aktif di properti ini.</div>
        ) : (
          <div className="overflow-x-auto border-t border-[#e4e0d8]">
            <table className="table-base min-w-[860px]">
              <thead><tr><th>Trainee</th><th>Departemen</th><th>Progres Item</th><th>AI Auto-Summary</th><th>Tahap Akhir</th><th className="text-right">Aksi</th></tr></thead>
              <tbody>
                {stats.trainees.map((trainee) => (
                  <tr key={trainee.id}>
                    <td><div className="flex items-center gap-3"><InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} size="sm" /><div className="min-w-0"><p className="whitespace-nowrap text-sm font-semibold text-slateink">{trainee.fullName}</p><p className="font-mono text-[11px] text-[#7b7f85]">{trainee.username}</p></div></div></td>
                    <td><p className="whitespace-nowrap text-xs font-semibold text-[#4b5563]">{trainee.department}</p><p className="text-[11px] text-[#7b7f85]">{trainee.cohort ?? "—"}</p></td>
                    <td><MiniProgress filled={trainee.filled} approved={trainee.approved} total={trainee.total} compact /></td>
                    <td>{trainee.aiScore !== null ? (<div className="space-y-1"><p className="flex items-center gap-1.5 text-sm font-bold text-slateink"><Sparkles className="h-3.5 w-3.5 text-forest" strokeWidth={1.9} />{trainee.aiScore}<span className="text-[10px] font-semibold uppercase tracking-wider text-[#7b7f85]">%</span></p><p className="text-[11px] text-[#7b7f85]">{trainee.approved}/{trainee.total} item disetujui</p></div>) : (<span className="text-[11px] text-[#7b7f85]">Belum ada</span>)}</td>
                    <td><TahapBadge trainee={trainee} /></td>
                    <td className="text-right"><div className="flex flex-col items-end gap-1.5"><Link href={`/evaluations/${trainee.id}`} className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[#d9d4cb] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#414854] transition-colors hover:bg-[#f7f6f2]">{!trainee.gmApprovedAt && trainee.confirmationAt && !trainee.hrdVerifiedAt ? "Verifikasi" : "Lihat Evaluasi"}</Link>{trainee.certificateId ? (<Link href={`/certificates/${trainee.certificateId}`} className="text-[11px] font-semibold text-forest hover:underline">Lihat sertifikat</Link>) : null}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>

      <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
        <section className={cn(CARD_CLASS, "flex flex-col p-5")}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f1eb] text-slateink"><Sparkles className="h-4 w-4" strokeWidth={1.9} /></span><h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">AI Auto-Summary</h2></div>
            <Link href={topAiTrainee ? `/evaluations/${topAiTrainee.id}` : "#ruang-tinjauan"} className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline">Lihat Detail<ArrowRight className="h-3 w-3" strokeWidth={2} /></Link>
          </div>
          {topAiTrainee && topScore !== null ? (
            <>
              <div className="mt-4 flex items-center gap-4">
                <div className="flex h-[82px] w-[82px] shrink-0 flex-col items-center justify-center rounded-full border-[8px] border-[#e2e5e3] bg-white"><span className="text-lg font-bold leading-none tracking-tight text-slateink">{masteryPercent}%</span><span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-[#7b7f85]">Dikuasai</span></div>
                <div className="min-w-0"><p className="text-xs font-semibold text-slateink">{topAiTrainee.fullName}</p><p className="mt-0.5 text-[11px] text-[#7b7f85]">{DEPARTMENT_LABELS[topAiTrainee.department] ?? topAiTrainee.department} · <span className="font-semibold text-[#5b6264]">{masteryApproved}/{masteryTotal} item disetujui</span></p></div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-forest-soft/70 px-3 py-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-forest">Sudah dikuasai</p><p className="mt-1 text-lg font-semibold leading-none tracking-tight text-slateink">{masteryPercent}%</p><p className="mt-1 text-[10px] text-[#5b6264]">{masteryApproved}/{masteryTotal} item disetujui</p></div>
                <div className={cn("rounded-xl px-3 py-2", masteryRemaining > 0 ? "bg-amber-50" : "bg-[#f7f6f2]")}><p className={cn("text-[10px] font-semibold uppercase tracking-wider", masteryRemaining > 0 ? "text-amber-700" : "text-[#7b7f85]")}>Belum dikuasai</p><p className="mt-1 text-lg font-semibold leading-none tracking-tight text-slateink">{Math.max(0, 100 - masteryPercent)}%</p><p className="mt-1 text-[10px] text-[#5b6264]">{masteryRemaining}/{masteryTotal} item tersisa</p></div>
              </div>
              <p className="mt-auto border-t border-[#e4e0d8] pt-3 text-[11px] text-[#7b7f85]">Rata-rata penguasaan <strong className="font-semibold text-slateink">{stats.avgReadiness !== null ? `${stats.avgReadiness}%` : "—"}</strong> · {scoredTrainees.length} dari {stats.totalTrainees} trainee sudah diringkas AI.</p>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-soft text-forest"><Sparkles className="h-5 w-5" strokeWidth={1.8} /></span><p className="mt-3 text-sm font-semibold text-slateink">Belum ada AI Auto-Summary</p><p className="mt-1 max-w-xs text-xs leading-relaxed text-[#7b7f85]">Pilih trainee di Ruang Tinjauan, lalu buat ringkasan di halaman evaluasi.</p></div>
          )}
        </section>

        <section className={cn(CARD_CLASS, "flex flex-col p-5")}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-soft text-forest"><Award className="h-4 w-4" strokeWidth={1.9} /></span><h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">E-Sertifikat</h2></div>
            <Link href="/hr/certificates" className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline">Kelola<ArrowRight className="h-3 w-3" strokeWidth={2} /></Link>
          </div>
          {latestCertificate ? (
            <>
              <Link href={`/certificates/${latestCertificate.id}`} className="mt-4 block overflow-hidden rounded-xl border border-[#e4e0d8] bg-[#f7f6f2]/40 shadow-sm transition-shadow hover:shadow-md" style={{ aspectRatio: "297 / 210" }} aria-label={`Lihat e-sertifikat ${latestCertificate.trainee_name ?? "trainee"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/certificates/${latestCertificate.id}/image`} alt={`E-sertifikat ${latestCertificate.trainee_name ?? "trainee"}`} className="h-full w-full object-cover" loading="lazy" />
              </Link>
              <div className="mt-3 min-w-0"><p className="truncate text-sm font-semibold text-slateink">{latestCertificate.trainee_name}</p><p className="mt-0.5 truncate text-[11px] text-[#7b7f85]">{latestCertificate.trainee_department ?? "—"} · {latestCertificate.certificate_number}</p><p className="mt-0.5 text-[11px] text-[#7b7f85]">Diterbitkan {formatDate(latestCertificate.issued_at)}</p></div>
              <Link href={`/certificates/${latestCertificate.id}`} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-soft px-4 py-2 text-xs font-semibold text-forest transition-colors hover:bg-[#d3eadc]"><Download className="h-4 w-4" strokeWidth={1.8} />Lihat / Unduh Sertifikat</Link>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-soft text-forest"><Award className="h-5 w-5" strokeWidth={1.8} /></span><p className="mt-3 text-sm font-semibold text-slateink">Belum ada sertifikat terbit</p><p className="mt-1 max-w-xs text-xs leading-relaxed text-[#7b7f85]">E-sertifikat terbit otomatis setelah keputusan final General Manager disimpan.</p></div>
          )}
        </section>

        <section className={cn(CARD_CLASS, "flex flex-col p-5 md:col-span-2 xl:col-span-1")}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f1eb] text-slateink"><History className="h-4 w-4" strokeWidth={1.9} /></span><h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">Aktivitas Terbaru</h2></div>
            <a href="/api/export?type=audit" download className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline">Ekspor Audit</a>
          </div>
          {recentLogs.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-8 text-center text-xs text-[#7b7f85]">Belum ada aktivitas tercatat.</div>
          ) : (
            <ol className="mt-4">
              {recentLogs.slice(0, 4).map((log, index, list) => {
                const actorName = log.actor_name ?? "Sistem";
                const traineeName = activityTraineeName(log, traineeById);
                const showTrainee = traineeName !== null && traineeName !== actorName;
                return (
                  <li key={log.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {index < list.length - 1 ? <span className="absolute left-[5px] top-3 h-full w-px bg-[#e4e0d8]" aria-hidden="true" /> : null}
                    <span className={cn("relative mt-1 h-[11px] w-[11px] shrink-0 rounded-full ring-4 ring-white", activityDotClass(log.action))} aria-hidden="true" />
                    <div className="min-w-0 flex-1"><p className="text-xs font-semibold leading-snug text-slateink">{ACTION_LABELS[log.action] ?? log.action}</p><p className="mt-0.5 truncate text-[11px] text-[#7b7f85]">{actorName}{showTrainee ? ` · ${traineeName}` : ""}</p><p className="mt-0.5 text-[10px] text-[#a3a6aa]">{formatDate(log.created_at)}</p></div>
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
