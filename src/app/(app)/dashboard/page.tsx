import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  Download,
  FileSpreadsheet,
  Gauge,
  GraduationCap,
  MailCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HrdDashboard } from "@/components/hrd-dashboard";
import { TraineeDashboard } from "@/components/trainee-dashboard";
import {
  DecisionBadge,
  InitialsAvatar,
  MiniProgress,
  PageHeader,
  StatCard,
  StatusPill,
} from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { participantChecklistPath } from "@/lib/navigation";
import { getPropertyStats } from "@/lib/queries";
import {
  isHrdRole,
  isParticipantRole,
  isSupervisorRole,
  type OpsSessionUser,
  type TraineeSummary,
} from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tinjau?: string }>;
}) {
  const user = await requireOpsPage();
  if (isParticipantRole(user.role)) {
    const checklistPath = participantChecklistPath(user.department);
    if (checklistPath) redirect(checklistPath);
    return <TraineeDashboard user={user} />;
  }
  if (isSupervisorRole(user.role)) redirect("/reviews");
  if (isHrdRole(user.role)) {
    const { tinjau } = await searchParams;
    const selectedTraineeId = Number(tinjau);
    return <HrdDashboard user={user} selectedTraineeId={Number.isInteger(selectedTraineeId) && selectedTraineeId > 0 ? selectedTraineeId : null} />;
  }
  return <LeadershipDashboard user={user} />;
}

/* ============================================================
   HRD MANAGER & GENERAL MANAGER
   ============================================================ */
function TahapBadge({ trainee }: { trainee: TraineeSummary }) {
  if (trainee.gmApprovedAt) {
    return (
      <div className="space-y-1">
        <DecisionBadge decision={trainee.decision} />
        <p className="text-[11px] text-muted">{formatDate(trainee.gmApprovedAt)}</p>
      </div>
    );
  }
  if (trainee.hrdVerifiedAt) return <StatusPill tone="info">Menunggu keputusan GM</StatusPill>;
  if (trainee.confirmationAt) return <StatusPill tone="warning">Menunggu persetujuan HRD</StatusPill>;
  return <StatusPill tone="neutral">Belum ada permintaan</StatusPill>;
}

async function LeadershipDashboard({ user }: { user: OpsSessionUser }) {
  const isHrd = isHrdRole(user.role);
  const stats = await getPropertyStats(user.propertyId);
  const highPriority = stats.trainees
    .filter((trainee) => trainee.confirmationAt !== null && trainee.gmApprovedAt === null)
    .sort((a, b) => Number(Boolean(b.hrdVerifiedAt)) - Number(Boolean(a.hrdVerifiedAt)));

  return (
    <div>
      <PageHeader
        eyebrow={isHrd ? "HRD Manager" : "General Manager"}
        title={isHrd ? "Dashboard Learning Journey" : "Dashboard Keputusan Final"}
        description={
          isHrd
            ? `Pantau kesiapan trainee di ${user.property.hotel_name}, tinjau permintaan kelulusan dari Supervisor Departemen, setujui permintaan, dan tinjau AI Auto-Summary sebelum keputusan akhir GM.`
            : `Tinjau permintaan kelulusan yang telah disetujui HRD di ${user.property.hotel_name}, lalu tetapkan keputusan akhir. E-sertifikat terbit otomatis setelah keputusan disimpan.`
        }
        actions={
          <>
            <a href="/api/export?type=recap" download className="btn-secondary">
              <FileSpreadsheet className="h-4 w-4" strokeWidth={1.8} />
              Ekspor Rekap CSV
            </a>
            <a href="/api/export?type=audit" download className="btn-secondary">
              <Download className="h-4 w-4" strokeWidth={1.8} />
              Ekspor Audit CSV
            </a>
          </>
        }
      />

      {!isHrd && stats.pendingGm > 0 ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm leading-relaxed text-amber-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} />
          <p>
            Ada <span className="font-bold">{stats.pendingGm} permintaan kelulusan</span> yang telah disetujui HRD dan
            menunggu keputusan final Anda.
          </p>
        </div>
      ) : null}
      {isHrd && stats.pendingHrd > 0 ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm leading-relaxed text-amber-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} />
          <p>
            Ada <span className="font-bold">{stats.pendingHrd} permintaan kelulusan</span> dari Supervisor Departemen
            yang menunggu persetujuan HRD.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Trainee Aktif"
          value={stats.totalTrainees}
          hint={`${stats.confirmed} permintaan kelulusan · ${stats.partialConfirmed} parsial`}
          icon={<GraduationCap className="h-5 w-5" strokeWidth={1.8} />}
          tone="navy"
        />
        <StatCard
          label={isHrd ? "Menunggu Persetujuan HRD" : "Menunggu Keputusan GM"}
          value={isHrd ? stats.pendingHrd : stats.pendingGm}
          hint={isHrd ? "Permintaan kelulusan belum disetujui HRD" : "Permintaan telah disetujui HRD"}
          icon={isHrd ? <UserCheck className="h-5 w-5" strokeWidth={1.8} /> : <MailCheck className="h-5 w-5" strokeWidth={1.8} />}
          tone={isHrd ? (stats.pendingHrd > 0 ? "amber" : "default") : stats.pendingGm > 0 ? "amber" : "default"}
        />
        <StatCard
          label="Rata-rata Penguasaan"
          value={stats.avgReadiness !== null ? `${stats.avgReadiness}%` : "—"}
          hint="Item dicentang & disetujui Supervisor"
          icon={<Gauge className="h-5 w-5" strokeWidth={1.8} />}
          tone="navy"
        />
        <StatCard
          label="Final & Bersertifikat"
          value={stats.finalized}
          hint={`${stats.certificates} e-sertifikat telah diterbitkan`}
          icon={<Award className="h-5 w-5" strokeWidth={1.8} />}
          tone="green"
        />
      </div>

      {isHrd ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Link href="/hr/users" className="card group flex items-center gap-3.5 p-4 transition-colors hover:border-ihg/40">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ihg-soft text-ihg">
              <Users className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy">Akun Operasional</p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted">Buat akun, reset PIN, aktif/nonaktifkan staf properti.</p>
            </div>
          </Link>
          <Link href="/hr/modules" className="card group flex items-center gap-3.5 p-4 transition-colors hover:border-ihg/40">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-navy">
              <BookOpenCheck className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy">Master Modul</p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted">Kelola modul onboarding umum dan 8 departemen.</p>
            </div>
          </Link>
          <Link href="/hr/certificates" className="card group flex items-center gap-3.5 p-4 transition-colors hover:border-ihg/40">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Award className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy">E-Sertifikat</p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted">Atur template sertifikat dinamis dan lihat sertifikat terbit.</p>
            </div>
          </Link>
        </div>
      ) : null}

      {highPriority.length > 0 ? (
        <section className="card mt-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-navy">
                {isHrd ? "Permintaan Menunggu Persetujuan HRD" : "Permintaan Menunggu Keputusan Final"}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {isHrd
                  ? "Permintaan kelulusan dari Supervisor Departemen yang belum disetujui HRD atau belum difinalisasi GM."
                  : "Permintaan kelulusan yang telah disetujui HRD dan belum difinalisasi GM."}
              </p>
            </div>
          </div>
          <ul className="divide-y divide-line/70">
            {highPriority.map((trainee) => (
              <li key={trainee.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3.5">
                  <InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy">{trainee.fullName}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {trainee.department} · {trainee.cohort ?? "—"} · diajukan {formatDate(trainee.confirmationAt)}
                      {trainee.confirmationIsPartial ? " (parsial)" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {trainee.aiScore !== null ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-navy">
                      <Sparkles className="h-3 w-3" strokeWidth={1.9} />
                      {trainee.aiScore}% dikuasai
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted">Belum ada AI summary</span>
                  )}
                  {trainee.hrdVerifiedAt ? (
                    <StatusPill tone="info">Disetujui HRD</StatusPill>
                  ) : (
                    <StatusPill tone="warning">Belum disetujui HRD</StatusPill>
                  )}
                  <Link href={`/evaluations/${trainee.id}`} className="btn-primary btn-sm">
                    {trainee.gmApprovedAt
                      ? "Lihat Evaluasi"
                      : isHrd
                        ? "Tinjau Permintaan"
                        : trainee.hrdVerifiedAt
                          ? "Beri Keputusan"
                          : "Lihat Detail"}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-navy">Rekap Seluruh Trainee</h2>
            <p className="mt-0.5 text-xs text-muted">
              {stats.revisionItems} item revisi · {stats.incompleteItems} item belum lengkap di seluruh properti.
            </p>
          </div>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted ring-1 ring-inset ring-line">
            {stats.trainees.length} trainee
          </span>
        </div>
        {stats.trainees.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-muted">Belum ada trainee aktif di properti ini.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[980px]">
              <thead>
                <tr>
                  <th>Trainee</th>
                  <th>Departemen</th>
                  <th>Progres Item</th>
                  <th>Permintaan Kelulusan</th>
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
                          <p className="whitespace-nowrap text-sm font-semibold text-navy">{trainee.fullName}</p>
                          <p className="font-mono text-[11px] text-muted">{trainee.username}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="whitespace-nowrap text-xs font-semibold text-ink">{trainee.department}</p>
                      <p className="text-[11px] text-muted">{trainee.cohort ?? "—"}</p>
                    </td>
                    <td>
                      <MiniProgress filled={trainee.filled} approved={trainee.approved} total={trainee.total} />
                    </td>
                    <td>
                      {trainee.confirmationAt ? (
                        <div className="space-y-1">
                          <StatusPill tone={trainee.confirmationIsPartial ? "warning" : "success"}>
                            {trainee.confirmationIsPartial ? "Parsial" : "Lengkap"}
                          </StatusPill>
                          <p className="text-[11px] text-muted">{formatDate(trainee.confirmationAt)}</p>
                        </div>
                      ) : (
                        <StatusPill tone="neutral">Belum ada permintaan</StatusPill>
                      )}
                    </td>
                    <td>
                      {trainee.aiScore !== null ? (
                        <div className="space-y-1">
                          <p className="flex items-center gap-1.5 text-sm font-bold text-navy">
                            <Sparkles className="h-3.5 w-3.5 text-ihg" strokeWidth={1.9} />
                            {trainee.aiScore}
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">%</span>
                          </p>
                          <p className="text-[11px] text-muted">
                            {trainee.approved}/{trainee.total} item disetujui
                          </p>
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted">Belum ada</span>
                      )}
                    </td>
                    <td>
                      <TahapBadge trainee={trainee} />
                    </td>
                    <td className="text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <Link href={`/evaluations/${trainee.id}`} className="btn-secondary btn-sm whitespace-nowrap">
                          {trainee.gmApprovedAt ? "Lihat Evaluasi" : isHrd ? "Tinjau Permintaan" : "Keputusan"}
                        </Link>
                        {trainee.certificateId ? (
                          <Link
                            href={`/certificates/${trainee.certificateId}`}
                            className="text-[11px] font-semibold text-ihg hover:underline"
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

      {stats.byDepartment.length > 0 ? (
        <section className="card mt-5 p-5 sm:p-6">
          <h2 className="text-base font-bold text-navy">Ringkasan per Departemen</h2>
          <p className="mt-1 text-xs text-muted">Jumlah trainee, permintaan kelulusan, dan rata-rata penguasaan.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.byDepartment.map((dept) => (
              <div key={dept.department} className="rounded-xl border border-line bg-surface/60 p-4">
                <p className="text-sm font-bold text-navy">{dept.department}</p>
                <p className="mt-1 text-[11px] text-muted">
                  {dept.total} trainee · {dept.confirmed} permintaan kelulusan
                </p>
                <div className="mt-3 flex items-end justify-between">
                  <span className="text-[11px] text-muted">Rata-rata penguasaan</span>
                  <span className="text-lg font-bold text-ihg">
                    {dept.avgReadiness !== null ? `${dept.avgReadiness}%` : "—"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
