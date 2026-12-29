import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  ClipboardList,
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
import { HrUserForm } from "@/components/hr-user-form";
import { TraineeDashboard } from "@/components/trainee-dashboard";
import {
  DecisionBadge,
  InitialsAvatar,
  MiniProgress,
  PageHeader,
  StatCard,
  StatusPill,
} from "@/components/ui";
import { UsersTable } from "@/components/users-table";
import { requireOpsPage } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { toManagedUsers } from "@/lib/managed-users";
import { getOpsUsersByProperty, getPropertyStats } from "@/lib/queries";
import type { OpsSessionUser, TraineeSummary } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireOpsPage();
  if (user.role === "trainee") return <TraineeDashboard user={user} />;
  if (user.role === "duty_manager") return <DutyManagerDashboard user={user} />;
  return <LeadershipDashboard user={user} />;
}

/* ============================================================
   DUTY MANAGER
   ============================================================ */
async function DutyManagerDashboard({ user }: { user: OpsSessionUser }) {
  const stats = await getPropertyStats(user.propertyId);
  const trainees = stats.trainees.filter((trainee) => trainee.department === user.department);
  const unconfirmed = trainees.filter((trainee) => trainee.confirmationAt === null).length;
  const awaitingReview = trainees.filter((trainee) => trainee.pending > 0 || trainee.revision > 0).length;
  const finalized = trainees.filter((trainee) => trainee.gmApprovedAt !== null).length;

  return (
    <div>
      <PageHeader
        eyebrow="Duty Manager"
        title={`Tinjauan Trainee · ${user.department ?? "Departemen"}`}
        description={`Anda meninjau checklist trainee pada departemen ${user.department ?? "—"} di ${user.property.hotel_name}. Setiap item dapat disetujui, diminta revisi, atau ditandai belum lengkap sebelum paket dikonfirmasi ke HRD & GM.`}
        actions={
          <Link href="/reviews" className="btn-primary">
            <ClipboardList className="h-4 w-4" strokeWidth={1.8} />
            Buka Ruang Tinjauan
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Trainee Binaan"
          value={trainees.length}
          hint={`Departemen ${user.department ?? "—"}`}
          icon={<Users className="h-5 w-5" strokeWidth={1.8} />}
          tone="navy"
        />
        <StatCard
          label="Belum Dikonfirmasi"
          value={unconfirmed}
          hint="Paket belum dikirim ke HRD & GM"
          icon={<ClipboardList className="h-5 w-5" strokeWidth={1.8} />}
          tone={unconfirmed > 0 ? "amber" : "default"}
        />
        <StatCard
          label="Perlu Ditinjau"
          value={awaitingReview}
          hint="Trainee dengan item menunggu tinjauan atau revisi"
          icon={<AlertTriangle className="h-5 w-5" strokeWidth={1.8} />}
          tone={awaitingReview > 0 ? "amber" : "default"}
        />
        <StatCard
          label="Selesai Final"
          value={finalized}
          hint="Keputusan final GM telah ditetapkan"
          icon={<Award className="h-5 w-5" strokeWidth={1.8} />}
          tone="green"
        />
      </div>

      <section className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-navy">Trainee Departemen {user.department ?? "—"}</h2>
            <p className="mt-0.5 text-xs text-muted">Pilih trainee untuk membuka ruang tinjauan item per item.</p>
          </div>
        </div>
        {trainees.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-muted">
            Belum ada trainee aktif pada departemen Anda.
          </div>
        ) : (
          <ul className="divide-y divide-line/70">
            {trainees.map((trainee) => (
              <li key={trainee.id} className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-3.5">
                  <InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-navy">{trainee.fullName}</p>
                      <span className="font-mono text-[11px] text-muted">{trainee.username}</span>
                      {trainee.cohort ? (
                        <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted ring-1 ring-inset ring-line">
                          {trainee.cohort}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-2 max-w-xs">
                      <MiniProgress filled={trainee.filled} approved={trainee.approved} total={trainee.total} compact />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {trainee.confirmationAt ? (
                        trainee.confirmationIsPartial ? (
                          <StatusPill tone="warning">Terkonfirmasi parsial</StatusPill>
                        ) : (
                          <StatusPill tone="success">Terkonfirmasi lengkap</StatusPill>
                        )
                      ) : (
                        <StatusPill tone="neutral">Belum dikonfirmasi</StatusPill>
                      )}
                      {trainee.pending > 0 ? <StatusPill tone="info">{trainee.pending} menunggu tinjauan</StatusPill> : null}
                      {trainee.revision > 0 ? <StatusPill tone="warning">{trainee.revision} perlu revisi</StatusPill> : null}
                      {trainee.incomplete > 0 ? <StatusPill tone="danger">{trainee.incomplete} belum lengkap</StatusPill> : null}
                      {trainee.unconfirmedCount > 0 && trainee.confirmationAt ? (
                        <StatusPill tone="warning">{trainee.unconfirmedCount} perubahan baru</StatusPill>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {trainee.gmApprovedAt ? <DecisionBadge decision={trainee.decision} /> : null}
                  <Link href={`/reviews?trainee=${trainee.id}`} className="btn-primary btn-sm">
                    <ClipboardList className="h-3.5 w-3.5" strokeWidth={1.8} />
                    {trainee.confirmationAt ? "Tinjau Ulang" : "Tinjau Checklist"}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 text-xs leading-relaxed text-muted">
        <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-ihg" strokeWidth={1.8} />
        <p>
          Paket dapat dikonfirmasi meskipun belum seluruh item disetujui (konfirmasi parsial) selama minimal satu item
          telah ditinjau. Setelah dikonfirmasi, HRD &amp; GM akan meninjau ringkasan AI dan menetapkan keputusan akhir.
        </p>
      </div>
    </div>
  );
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
  if (trainee.confirmationAt) return <StatusPill tone="warning">Menunggu verifikasi HRD</StatusPill>;
  return <StatusPill tone="neutral">Belum dikonfirmasi DM</StatusPill>;
}

async function LeadershipDashboard({ user }: { user: OpsSessionUser }) {
  const isHrd = user.role === "hrd";
  const [stats, opsUsers] = await Promise.all([
    getPropertyStats(user.propertyId),
    isHrd ? getOpsUsersByProperty(user.propertyId) : Promise.resolve([]),
  ]);
  const managedUsers = toManagedUsers(opsUsers, user.id);
  const managedActive = managedUsers.filter((entry) => entry.isActive).length;
  const managedLocked = managedUsers.filter((entry) => entry.mustChangePin).length;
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
            ? `Pantau kesiapan trainee di ${user.property.hotel_name}, verifikasi paket yang telah dikonfirmasi Duty Manager, dan tinjau AI Auto-Summary sebelum keputusan akhir GM.`
            : `Tinjau paket yang telah diverifikasi HRD di ${user.property.hotel_name}, lalu tetapkan keputusan akhir. E-sertifikat terbit otomatis setelah keputusan disimpan.`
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
            Ada <span className="font-bold">{stats.pendingGm} paket</span> yang telah diverifikasi HRD dan menunggu
            keputusan final Anda.
          </p>
        </div>
      ) : null}
      {isHrd && stats.pendingHrd > 0 ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm leading-relaxed text-amber-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} />
          <p>
            Ada <span className="font-bold">{stats.pendingHrd} paket</span> yang telah dikonfirmasi Duty Manager dan
            menunggu verifikasi HRD.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Trainee Aktif"
          value={stats.totalTrainees}
          hint={`${stats.confirmed} paket terkonfirmasi · ${stats.partialConfirmed} parsial`}
          icon={<GraduationCap className="h-5 w-5" strokeWidth={1.8} />}
          tone="navy"
        />
        <StatCard
          label={isHrd ? "Menunggu Verifikasi HRD" : "Menunggu Keputusan GM"}
          value={isHrd ? stats.pendingHrd : stats.pendingGm}
          hint={isHrd ? "Paket terkonfirmasi DM belum diverifikasi" : "Paket telah diverifikasi HRD"}
          icon={isHrd ? <UserCheck className="h-5 w-5" strokeWidth={1.8} /> : <MailCheck className="h-5 w-5" strokeWidth={1.8} />}
          tone={isHrd ? (stats.pendingHrd > 0 ? "amber" : "default") : stats.pendingGm > 0 ? "amber" : "default"}
        />
        <StatCard
          label="Rata-rata Readiness"
          value={stats.avgReadiness !== null ? stats.avgReadiness : "—"}
          hint="Skor AI Auto-Summary trainee yang sudah dinilai"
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
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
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
                {isHrd ? "Ruang Tinjauan — Paket Menunggu Tindak Lanjut HRD" : "Ruang Tinjauan — Paket Menunggu Keputusan Final"}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {isHrd
                  ? "Ringkasan paket yang sudah dikonfirmasi Duty Manager dan belum difinalisasi GM."
                  : "Ringkasan paket terkonfirmasi yang belum difinalisasi — dahulukan yang sudah diverifikasi HRD."}
              </p>
            </div>
            <Link href="/reviews" className="btn-secondary btn-sm">
              Buka Ruang Tinjauan
            </Link>
          </div>
          <ul className="divide-y divide-line/70">
            {highPriority.map((trainee) => (
              <li key={trainee.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3.5">
                  <InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy">{trainee.fullName}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {trainee.department} · {trainee.cohort ?? "—"} · dikonfirmasi {formatDate(trainee.confirmationAt)}
                      {trainee.confirmationIsPartial ? " (parsial)" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {trainee.aiScore !== null ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-navy">
                      <Sparkles className="h-3 w-3" strokeWidth={1.9} />
                      {trainee.aiScore} · {trainee.aiAction}
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted">Belum ada AI summary</span>
                  )}
                  {trainee.hrdVerifiedAt ? (
                    <StatusPill tone="info">Terverifikasi HRD</StatusPill>
                  ) : (
                    <StatusPill tone="warning">Belum diverifikasi HRD</StatusPill>
                  )}
                  <Link href={`/evaluations/${trainee.id}`} className="btn-primary btn-sm">
                    {isHrd ? "Verifikasi Paket" : trainee.hrdVerifiedAt ? "Beri Keputusan" : "Lihat Detail"}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {isHrd ? (
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ihg">Manajemen Akun</p>
              <h2 className="mt-0.5 text-lg font-bold text-navy">Kelola Akun</h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                Tambah akun operasional, lihat nama dan kredensialnya, lalu klik salah satu akun untuk reset PIN,
                nonaktifkan/aktifkan, atau menghapus.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-white px-2.5 py-1 text-navy ring-1 ring-inset ring-line">
                {managedActive} aktif
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 text-navy ring-1 ring-inset ring-line">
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
                  <th>Konfirmasi DM</th>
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
                        <StatusPill tone="neutral">Belum dikonfirmasi</StatusPill>
                      )}
                    </td>
                    <td>
                      {trainee.aiScore !== null ? (
                        <div className="space-y-1">
                          <p className="flex items-center gap-1.5 text-sm font-bold text-navy">
                            <Sparkles className="h-3.5 w-3.5 text-ihg" strokeWidth={1.9} />
                            {trainee.aiScore}
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">/100</span>
                          </p>
                          <p className="text-[11px] text-muted">{trainee.aiAction}</p>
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
                          {trainee.gmApprovedAt ? "Lihat Evaluasi" : isHrd ? "Verifikasi" : "Keputusan"}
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
          <p className="mt-1 text-xs text-muted">Jumlah trainee, paket terkonfirmasi, dan rata-rata readiness score.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.byDepartment.map((dept) => (
              <div key={dept.department} className="rounded-xl border border-line bg-surface/60 p-4">
                <p className="text-sm font-bold text-navy">{dept.department}</p>
                <p className="mt-1 text-[11px] text-muted">
                  {dept.total} trainee · {dept.confirmed} terkonfirmasi
                </p>
                <div className="mt-3 flex items-end justify-between">
                  <span className="text-[11px] text-muted">Rata-rata readiness</span>
                  <span className="text-lg font-bold text-ihg">{dept.avgReadiness !== null ? dept.avgReadiness : "—"}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
