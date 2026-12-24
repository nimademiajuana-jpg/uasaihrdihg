import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  Download,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { TraineeModules } from "@/components/trainee-modules";
import { DECISION_LABELS, DEPARTMENT_LABELS, SLUG_BY_DEPARTMENT } from "@/lib/constants";
import { cn, formatDateTime, percent } from "@/lib/format";
import { getTraineeOverview } from "@/lib/queries";
import type { OpsSessionUser, TraineeModuleItem } from "@/lib/types";

function ModuleCheck({ checked }: { checked: boolean }) {
  return checked ? (
    <span
      className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] bg-forest text-white"
      aria-label="Sudah dicentang"
    >
      <Check className="h-3 w-3" strokeWidth={3.2} />
    </span>
  ) : (
    <span
      className="mt-0.5 block h-[18px] w-[18px] shrink-0 rounded-[4px] border-[1.5px] border-[#8a8d95]"
      aria-label="Belum dicentang"
    />
  );
}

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

  const { counts, latestConfirmation, finalDecision, certificate, finalized, unconfirmedCount } = overview;
  const deptSlug = user.department ? SLUG_BY_DEPARTMENT[user.department] : null;
  const deptLabel = DEPARTMENT_LABELS[user.department ?? ""] ?? user.department ?? "Departemen";
  const checklistHref = deptSlug ? `/checklist/${deptSlug}` : "/dashboard";
  const onboardingItems = overview.items.filter((item) => item.scope === "onboarding");
  const departmentItems: TraineeModuleItem[] = overview.items.filter((item) => item.scope === "department");
  const progress = percent(counts.filled, counts.total);
  const revisionCount = counts.revision + counts.incomplete;
  const rejected = finalDecision?.decision === "tidak_dilanjutkan";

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

        {certificate ? (
          <Link
            href={`/certificates/${certificate.id}`}
            className="inline-flex shrink-0 items-center gap-2.5 self-start rounded-full px-2 py-1.5 text-sm font-semibold text-slateink transition-colors hover:text-forest sm:mt-1"
          >
            <Download className="h-[18px] w-[18px]" strokeWidth={1.9} />
            Unduh Sertifikat
          </Link>
        ) : (
          <span
            aria-disabled="true"
            title="E-sertifikat tersedia setelah keputusan final General Manager."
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
          {counts.filled} dari {counts.total} modul terisi · {counts.approved} disetujui Duty Manager
        </p>
      </div>

      {/* Pemberitahuan */}
      <div className="mt-5 space-y-3">
        {unconfirmedCount > 0 && !finalized ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[13px] leading-relaxed text-amber-800">
            <AlertTriangle className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
            <p>
              Ada <span className="font-bold">{unconfirmedCount} perubahan</span> sejak paket terakhir dikonfirmasi Duty
              Manager. Perubahan tersebut perlu ditinjau ulang sebelum dikirim kembali ke HRD &amp; GM.
            </p>
          </div>
        ) : null}

        {revisionCount > 0 && !finalized ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[13px] leading-relaxed text-amber-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <RefreshCw className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
              <p>
                Ada <span className="font-bold">{revisionCount} modul</span> yang perlu ditindaklanjuti (
                {counts.revision} revisi · {counts.incomplete} belum lengkap). Periksa catatan Duty Manager di halaman
                checklist.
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

        {finalized && finalDecision?.decision ? (
          <section
            className={cn(
              "flex flex-col gap-4 rounded-2xl border px-5 py-4 sm:flex-row sm:items-center sm:justify-between",
              rejected ? "border-red-200 bg-red-50" : "border-[#cfe6d9] bg-forest-soft",
            )}
          >
            <div className="flex items-start gap-3.5">
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white",
                  rejected ? "text-red-600" : "text-forest",
                )}
              >
                {rejected ? (
                  <AlertTriangle className="h-5 w-5" strokeWidth={1.8} />
                ) : (
                  <Award className="h-5 w-5" strokeWidth={1.8} />
                )}
              </span>
              <div>
                <p className={cn("text-[10px] font-semibold uppercase tracking-[0.16em]", rejected ? "text-red-700" : "text-forest")}>
                  Keputusan Final General Manager
                </p>
                <p className={cn("mt-1 text-lg font-bold leading-tight", rejected ? "text-red-900" : "text-slateink")}>
                  {DECISION_LABELS[finalDecision.decision] ?? finalDecision.decision}
                </p>
                <p className={cn("mt-1 text-[11px] leading-relaxed", rejected ? "text-red-800" : "text-forest")}>
                  Ditetapkan {formatDateTime(finalDecision.gm_approved_at)} oleh {finalDecision.gm_name ?? "General Manager"}
                  {finalDecision.notes ? ` · “${finalDecision.notes}”` : ""}
                </p>
              </div>
            </div>
            {certificate ? (
              <Link
                href={`/certificates/${certificate.id}`}
                className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#185837] sm:self-auto"
              >
                <Award className="h-3.5 w-3.5" strokeWidth={1.9} />
                Lihat E-Sertifikat
              </Link>
            ) : null}
          </section>
        ) : null}
      </div>

      {/* General Onboarding */}
      <section className="mt-7 rounded-2xl border border-[#e4e0d8] bg-white px-5 py-6 shadow-[0_1px_3px_rgba(30,41,59,0.04)] sm:px-7 sm:py-7">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#828690]">General Onboarding</p>
            <h2 className="mt-1.5 text-[16px] font-semibold leading-snug text-slateink sm:text-[17px]">
              General Onboarding &amp; IHG Brand Standards
            </h2>
          </div>
          <CountSummary
            filled={counts.onboarding.filled}
            approved={counts.onboarding.approved}
            total={counts.onboarding.total}
            className="shrink-0 sm:pt-5 sm:text-right"
          />
        </div>

        <div className="mt-5 border-t border-[#efebe4] pt-5">
          {onboardingItems.length === 0 ? (
            <p className="text-sm text-[#8a8d95]">Belum ada modul onboarding untuk properti ini.</p>
          ) : (
            <ul className="grid gap-x-10 gap-y-4 md:grid-cols-2">
              {onboardingItems.map((item) => (
                <li key={item.moduleId} className="flex items-start gap-3">
                  <ModuleCheck checked={item.isChecked} />
                  <Link
                    href="/onboarding"
                    className="text-[13.5px] font-medium leading-snug text-[#4b5563] transition-colors hover:text-forest"
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#f1ede7] pt-4">
            <p className="text-[11px] leading-relaxed text-[#8a8d95]">
              Modul pengenalan budaya, kebijakan, dan standar layanan IHG untuk seluruh trainee.
            </p>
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
          <span className="font-semibold text-[#5b6264]">Konfirmasi terakhir:</span>{" "}
          {formatDateTime(latestConfirmation.confirmed_at)} oleh {latestConfirmation.confirmer_name ?? "Duty Manager"} ·{" "}
          {latestConfirmation.approved_count}/{latestConfirmation.total_items} modul disetujui ·{" "}
          {latestConfirmation.is_partial === 1 ? "paket parsial" : "paket lengkap"}
          {latestConfirmation.note ? ` · “${latestConfirmation.note}”` : ""}
        </p>
      ) : null}
    </div>
  );
}
