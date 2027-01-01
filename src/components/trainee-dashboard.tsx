import {
  AlertTriangle,
  ArrowRight,
  Download,
  LogOut,
  RefreshCw,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { TraineeModules } from "@/components/trainee-modules";
import { DEPARTMENT_LABELS, SLUG_BY_DEPARTMENT } from "@/lib/constants";
import { cn, formatDateTime, percent } from "@/lib/format";
import { getTraineeOverview } from "@/lib/queries";
import type { OpsSessionUser, TraineeModuleItem } from "@/lib/types";

function CountSummary({
  filled,
  approved,
  total,
  className,
}: {
  filled: number;
  approved: number;
  total: number;
  className?: string;
}) {
  return (
    <p className={cn("text-xs text-[#8a8d95]", className)}>
      Completed:{" "}
      <span className="font-semibold text-[#5b6264]">
        {filled} / {total}
      </span>
      <span className="mx-2 text-[#cfd2d4]">·</span>
      Verified:{" "}
      <span className="font-semibold text-[#5b6264]">
        {approved} / {total}
      </span>
    </p>
  );
}

export async function TraineeDashboard({ user }: { user: OpsSessionUser }) {
  const overview = await getTraineeOverview(user.id);
  if (!overview) {
    return <p className="text-sm text-[#7b7f85]">Data trainee tidak ditemukan.</p>;
  }

  const { counts, latestConfirmation, certificate, finalized, unconfirmedCount } = overview;
  const publishedCertificate =
    certificate && certificate.is_published === 1 ? certificate : null;
  const deptSlug = user.department ? SLUG_BY_DEPARTMENT[user.department] : null;
  const deptLabel = DEPARTMENT_LABELS[user.department ?? ""] ?? user.department ?? "Departemen";
  const checklistHref = deptSlug ? `/checklist/${deptSlug}` : "/dashboard";
  const departmentItems: TraineeModuleItem[] = overview.items.filter((item) => item.scope === "department");
  const progress = percent(counts.filled, counts.total);
  const revisionCount = counts.revision + counts.incomplete;

  return (
    <div>
      {/* Judul halaman + aksi unduh sertifikat */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.01em] text-slateink sm:text-[32px]">
            My Learning Journey
          </h1>
          <p className="mt-1.5 text-[13px] text-[#7b7f85]">Training - Department: {deptLabel}</p>
        </div>

        {publishedCertificate ? (
          <Link
            href={`/certificates/${publishedCertificate.id}`}
            className="inline-flex shrink-0 items-center gap-2.5 self-start rounded-full px-2 py-1.5 text-sm font-semibold text-slateink transition-colors hover:text-forest sm:mt-1"
          >
            <Download className="h-[18px] w-[18px]" strokeWidth={1.9} />
            Unduh Sertifikat
          </Link>
        ) : (
          <span
            aria-disabled="true"
            title={
              certificate
                ? "E-sertifikat sedang menunggu diunggah HRD ke halaman trainee."
                : "E-sertifikat tersedia setelah keputusan final General Manager."
            }
            className="inline-flex shrink-0 cursor-not-allowed items-center gap-2.5 self-start rounded-full px-2 py-1.5 text-sm font-semibold text-[#a3a6aa] sm:mt-1"
          >
            <Download className="h-[18px] w-[18px]" strokeWidth={1.9} />
            Unduh Sertifikat
          </span>
        )}
      </div>

      {/* Progres modul */}
      <div className="mt-7">
        <p className="text-[13px] text-[#4b5563]">
          <span className="text-[15px] font-bold text-slateink">{progress}%</span>{" "}
          <span className="font-medium">Modules Completed</span>
        </p>
        <div
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#e2e5e3]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label="Progres modul terisi"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#397058] to-[#24624d] transition-[width] duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] text-[#8a8d95]">
          {counts.filled} dari {counts.total} modul terisi · {counts.approved} disetujui Supervisor
        </p>
      </div>

      {/* Pemberitahuan */}
      <div className="mt-5 space-y-3">
        {unconfirmedCount > 0 && !finalized ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[13px] leading-relaxed text-amber-800">
            <AlertTriangle className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
            <p>
              Ada <span className="font-bold">{unconfirmedCount} perubahan</span> sejak permintaan kelulusan terakhir
              diajukan. Perubahan tersebut perlu ditinjau ulang sebelum Supervisor Departemen mengajukan pembaruan
              permintaan kelulusan ke HRD dan keputusan GM.
            </p>
          </div>
        ) : null}

        {revisionCount > 0 && !finalized ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[13px] leading-relaxed text-amber-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <RefreshCw className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
              <p>
                Ada <span className="font-bold">{revisionCount} modul</span> yang perlu ditindaklanjuti (
                {counts.revision} revisi · {counts.incomplete} belum lengkap). Periksa catatan Supervisor Departemen
                di halaman checklist.
              </p>
            </div>
            <Link
              href={checklistHref}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 ring-1 ring-inset ring-amber-200 transition-colors hover:bg-amber-100 sm:self-auto"
            >
              Buka Checklist
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
          </div>
        ) : null}

      </div>

      {/* General Onboarding: daftar checklist hanya tampil di halaman onboarding */}
      <section className="mt-7 rounded-2xl border border-[#e4e0d8] bg-white px-5 py-5 shadow-[0_1px_3px_rgba(30,41,59,0.04)] sm:px-7 sm:py-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#828690]">General Onboarding</p>
            <h2 className="mt-1.5 text-[16px] font-semibold leading-snug text-slateink sm:text-[17px]">
              General Onboarding &amp; IHG Brand Standards
            </h2>
            <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-[#8a8d95]">
              Modul pengenalan budaya, kebijakan, dan standar layanan IHG untuk seluruh trainee.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5 lg:flex-col lg:items-end lg:gap-2.5">
            <CountSummary
              filled={counts.onboarding.filled}
              approved={counts.onboarding.approved}
              total={counts.onboarding.total}
              className="shrink-0 sm:text-right"
            />
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1.5 rounded-full bg-forest-soft px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-[#d3eadc]"
            >
              Buka Onboarding
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
          </div>
        </div>
      </section>

      {/* Department Modules */}
      <h2 className="mb-3.5 mt-9 text-[19px] font-semibold tracking-[-0.01em] text-slateink sm:text-[21px]">
        Department Modules
      </h2>
      <TraineeModules
        modules={departmentItems}
        departmentLabel={deptLabel}
        departmentSlug={deptSlug}
        counts={counts.department}
      />

      {latestConfirmation ? (
        <p className="mt-5 text-[11px] leading-relaxed text-[#8a8d95]">
          <span className="font-semibold text-[#5b6264]">Permintaan kelulusan terakhir:</span>{" "}
          {formatDateTime(latestConfirmation.confirmed_at)} oleh{" "}
          {latestConfirmation.confirmer_name ?? "Supervisor Departemen"} ·{" "}
          {latestConfirmation.approved_count}/{latestConfirmation.total_items} modul disetujui ·{" "}
          {latestConfirmation.is_partial === 1 ? "paket parsial" : "paket lengkap"}
          {latestConfirmation.note ? ` · “${latestConfirmation.note}”` : ""}
        </p>
      ) : null}

      {/* Navigasi kecil di pojok kiri bawah */}
      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#e4e0d8] pt-4">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-semibold text-slateink transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <Settings className="h-3.5 w-3.5" strokeWidth={2} />
          Pengaturan PIN
        </Link>
        <a
          href="/api/auth/logout"
          aria-label="Keluar dari portal"
          className="inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-semibold text-brand transition-colors hover:text-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={2} />
          Keluar
        </a>
      </div>
    </div>
  );
}
