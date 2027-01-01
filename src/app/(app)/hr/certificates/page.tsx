import { Award, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CertificateTemplateForm } from "@/components/certificate-template-form";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { DEPARTMENT_LABELS } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/format";
import { getCertificateTemplate, getIssuedCertificates } from "@/lib/queries";
import { LEADERSHIP_ROLES, isHrdRole } from "@/lib/types";

export const metadata: Metadata = { title: "E-Sertifikat" };

export default async function HrCertificatesPage() {
  const user = await requireOpsPage(LEADERSHIP_ROLES);
  const canEdit = isHrdRole(user.role);
  const [template, certificates] = await Promise.all([
    getCertificateTemplate(user.propertyId),
    getIssuedCertificates(user.propertyId),
  ]);
  const fallbackPrefix = `IHG-${user.property.code}/LJ`;

  return (
    <div>
      <PageHeader
        eyebrow="Penerbitan & Konfigurasi"
        title={canEdit ? "E-Sertifikat" : "E-Sertifikat (Hanya Baca)"}
        description={`Sertifikat dibuat otomatis setelah keputusan final GM, lalu diunggah HRD melalui menu Verifikasi agar tampil di halaman trainee. Konfigurasi template berlaku untuk sertifikat berikutnya di ${user.property.hotel_name}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {certificates.length} sertifikat terbit
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {template ? `Prefix ${template.certificate_prefix}` : "Belum ada template"}
            </span>
          </div>
        }
      />

      <CertificateTemplateForm
        template={template}
        fallbackHotelName={user.property.hotel_name}
        fallbackPrefix={fallbackPrefix}
        propertyCode={user.property.code}
        canEdit={canEdit}
      />

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line bg-surface/70 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-navy">Sertifikat Terbit</h2>
            <p className="mt-0.5 text-[11px] text-muted">
              Nomor mengikuti pola PREFIX/TAHUN/000N dan tidak pernah diulang.
            </p>
          </div>
          <a href="/api/export?type=recap" download className="btn-secondary btn-sm">
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.8} />
            Ekspor Rekap CSV
          </a>
        </div>

        {certificates.length === 0 ? (
          <div className="px-5 py-6">
            <EmptyState
              icon={<Award className="h-5 w-5 text-ihg" strokeWidth={1.7} />}
              title="Belum ada sertifikat terbit"
              description="Sertifikat akan terbit otomatis setelah HRD menyetujui permintaan kelulusan Supervisor dan GM mengambil keputusan final."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base min-w-[860px]">
              <thead>
                <tr>
                  <th>No. Sertifikat</th>
                  <th>Trainee</th>
                  <th>Departemen</th>
                  <th>Cohort</th>
                  <th>Tanggal Terbit</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {certificates.map((cert) => (
                  <tr key={cert.id}>
                    <td>
                      <p className="font-mono text-xs font-semibold text-navy">{cert.certificate_number}</p>
                      <p className="mt-0.5 text-[10px] text-muted">ID #{cert.id}</p>
                    </td>
                    <td>
                      <p className="text-sm font-semibold text-ink">{cert.trainee_name ?? "—"}</p>
                    </td>
                    <td>
                      <p className="text-xs font-medium text-ink">
                        {cert.trainee_department
                          ? DEPARTMENT_LABELS[cert.trainee_department] ?? cert.trainee_department
                          : "—"}
                      </p>
                    </td>
                    <td>
                      <p className="text-xs text-muted">{cert.trainee_cohort ?? "—"}</p>
                    </td>
                    <td>
                      <p className="whitespace-nowrap text-xs font-medium text-ink">
                        {formatDate(cert.issued_at)}
                      </p>
                      <p className="text-[10px] text-muted">{formatDateTime(cert.issued_at)}</p>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <StatusPill tone={cert.is_published === 1 ? "success" : "warning"} dot={false}>
                          {cert.is_published === 1 ? "Terbit" : "Belum Diunggah"}
                        </StatusPill>
                        <Link href={`/certificates/${cert.id}`} className="btn-secondary btn-sm">
                          Lihat Sertifikat
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-[11px] leading-relaxed text-muted">
        <Award className="mt-0.5 h-4 w-4 shrink-0 text-ihg" strokeWidth={1.8} />
        <p>
          Perubahan template hanya memengaruhi sertifikat yang akan diterbitkan — sertifikat yang sudah terbit tetap
          memakai nomor, warna, dan penandatangan saat penerbitan.
        </p>
      </div>
    </div>
  );
}
