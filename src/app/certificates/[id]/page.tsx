import { ArrowLeft, Award, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { getOpsSession } from "@/lib/auth";
import { DEPARTMENT_LABELS } from "@/lib/constants";
import { formatDate, initials } from "@/lib/format";
import { participantChecklistPath } from "@/lib/navigation";
import { getCertificateById } from "@/lib/queries";
import { isHrdRole, isParticipantRole } from "@/lib/types";

export const metadata: Metadata = { title: "Detail E-Sertifikat" };

const ACCENT_RE = /^#[0-9A-Fa-f]{6}$/;

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getOpsSession();
  if (!user) redirect("/login");
  if (user.mustChangePin) redirect("/settings");

  const { id: idParam } = await params;
  const certificateId = Number(idParam);
  if (!Number.isInteger(certificateId) || certificateId <= 0) notFound();

  const cert = await getCertificateById(certificateId);
  if (!cert) notFound();

  const isParticipant = isParticipantRole(user.role);
  if (!isParticipant && !isHrdRole(user.role)) notFound();
  if (isParticipant && (cert.trainee_id !== user.id || cert.is_published !== 1)) notFound();
  if (!isParticipant && cert.property_id !== user.propertyId) notFound();

  const accent = ACCENT_RE.test(cert.accent_color ?? "") ? cert.accent_color! : "#1B365D";
  const accentSoft = `${accent}59`;
  const backHref = isParticipant
    ? (participantChecklistPath(user.department) ?? "/dashboard")
    : "/hr/certificates";
  const backLabel = isParticipant ? "Kembali ke Checklist" : "Kembali ke E-Sertifikat";
  const department = cert.trainee_department
    ? DEPARTMENT_LABELS[cert.trainee_department] ?? cert.trainee_department
    : "—";
  const cohort = cert.trainee_cohort || "—";
  const monogram = initials(cert.brand ?? "IHG");

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      {/* Toolbar cetak */}
      <header className="no-print sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href={backHref} className="btn-ghost btn-sm shrink-0">
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span className="hidden sm:inline">{backLabel}</span>
              <span className="sm:hidden">Kembali</span>
            </Link>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold text-navy">E-Sertifikat Learning Journey</p>
              <p className="truncate font-mono text-[11px] text-muted">{cert.certificate_number}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <PrintButton />
            <a href={`/api/certificates/${cert.id}/image`} download className="btn-secondary btn-sm">
              <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span className="hidden sm:inline">Unduh SVG</span>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">
        {/* Sertifikat landscape A4 */}
        <div
          className="@container relative w-full overflow-hidden bg-white shadow-[0_18px_50px_-20px_rgba(15,23,42,0.35)] print:shadow-none"
          style={{ aspectRatio: "297 / 210" }}
        >
          {/* Bingkai luar */}
          <div
            className="pointer-events-none absolute inset-0 border-[0.35cqw]"
            style={{ borderColor: accent }}
          />
          <div
            className="pointer-events-none absolute inset-[1.7cqw] border-[0.12cqw]"
            style={{ borderColor: accentSoft }}
          />
          {/* Bar aksen atas */}
          <div className="absolute inset-x-0 top-0 h-[1.6cqw]" style={{ backgroundColor: accent }} />

          <div className="flex h-full flex-col items-center px-[8cqw] pb-[4.5cqw] pt-[6cqw] text-center">
            {/* Identitas hotel / brand */}
            {cert.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cert.logo_url}
                alt={`Logo ${cert.hotel_name ?? ""}`}
                className="h-[7cqw] w-auto max-w-[24cqw] object-contain"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <span
                className="flex h-[7cqw] w-[7cqw] items-center justify-center rounded-full text-[2.4cqw] font-bold text-white"
                style={{ backgroundColor: accent }}
              >
                {monogram}
              </span>
            )}
            <p className="mt-[1.6cqw] text-[1.35cqw] font-semibold uppercase tracking-[0.55cqw] text-slate-500">
              {cert.brand ?? "IHG Hotels & Resorts"}
            </p>
            <h1 className="mt-[0.8cqw] font-serif text-[4.4cqw] leading-tight text-navy">
              Sertifikat Penyelesaian
            </h1>
            <p className="mt-[0.5cqw] text-[1.5cqw] uppercase tracking-[0.5cqw] text-slate-500">
              Learning Journey Program
            </p>
            <div className="mt-[1.4cqw] h-[0.25cqw] w-[26cqw]" style={{ backgroundColor: accent }} />

            {/* Penerima */}
            <p className="mt-[2.2cqw] text-[1.5cqw] text-slate-500">Diberikan kepada</p>
            <p className="mt-[0.8cqw] max-w-full font-serif text-[5cqw] leading-[1.12] text-navy [overflow-wrap:anywhere]">
              {cert.trainee_name ?? "Trainee"}
            </p>
            <p className="mt-[1.2cqw] text-[1.7cqw] leading-snug text-ink">
              telah menyelesaikan seluruh rangkaian Learning Journey sebagai
            </p>
            <p className="mt-[0.6cqw] text-[2cqw] font-bold" style={{ color: accent }}>
              {department} · Cohort {cohort}
            </p>
            <p className="mt-[1.6cqw] font-serif text-[3cqw] leading-snug text-navy">
              {cert.hotel_name ?? cert.property_code ?? "IHG Hotel"}
            </p>
            <p className="mt-[0.6cqw] text-[1.3cqw] uppercase tracking-[0.3cqw] text-slate-500">
              IHG Hotels &amp; Resorts · Learning Journey
            </p>

            {/* Penandatangan */}
            <div className="mt-auto flex w-full items-end justify-between gap-[8cqw] pt-[2.5cqw]">
              <div className="flex-1">
                <div className="mx-auto h-px w-[70%] bg-slate-400" />
                <p className="mt-[0.9cqw] font-serif text-[2.4cqw] leading-tight text-ink [overflow-wrap:anywhere]">
                  {cert.signatory_hr_name || "HRD Manager"}
                </p>
                <p className="mt-[0.3cqw] text-[1.3cqw] uppercase tracking-[0.3cqw] text-slate-500">
                  HRD Manager
                </p>
              </div>
              <div className="flex-1">
                <div className="mx-auto h-px w-[70%] bg-slate-400" />
                <p className="mt-[0.9cqw] font-serif text-[2.4cqw] leading-tight text-ink [overflow-wrap:anywhere]">
                  {cert.signatory_gm_name || "General Manager"}
                </p>
                <p className="mt-[0.3cqw] text-[1.3cqw] uppercase tracking-[0.3cqw] text-slate-500">
                  General Manager
                </p>
              </div>
            </div>

            {/* Footer nomor & tanggal */}
            <p className="mt-[2.4cqw] text-[1.5cqw] text-slate-500">
              No. Sertifikat:{" "}
              <span className="font-mono font-semibold text-ink">{cert.certificate_number}</span>
              {" · "}Diterbitkan: {formatDate(cert.issued_at)}
            </p>
            <p className="mt-[0.6cqw] text-[1.25cqw] text-slate-400">
              Diterbitkan secara elektronik melalui IHG Learning Journey Tracker
            </p>
          </div>
        </div>

        {/* Keterangan di bawah sertifikat */}
        <div className="no-print mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 text-xs leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Award className="mt-0.5 h-4 w-4 shrink-0 text-ihg" strokeWidth={1.8} />
            <p>
              Sertifikat elektronik ini diterbitkan setelah persetujuan HRD atas permintaan kelulusan dan tanda tangan akhir General Manager. Gunakan tombol
              cetak untuk menyimpan sebagai PDF (A4 landscape) atau unduh file SVG-nya.
            </p>
          </div>
          <p className="shrink-0 font-mono text-[11px] text-slate-400">ID #{cert.id}</p>
        </div>
      </main>
    </div>
  );
}
