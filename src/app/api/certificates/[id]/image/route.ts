import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { formatDate, escapeXml } from "@/lib/format";
import { getCertificateById } from "@/lib/queries";
import { isHrdRole, isParticipantRole } from "@/lib/types";

function initials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiOps(request);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const { id: idParam } = await context.params;
  const certificateId = Number(idParam);
  if (!Number.isInteger(certificateId) || certificateId <= 0) return jsonError("Sertifikat tidak valid.", 400);

  const cert = await getCertificateById(certificateId);
  if (!cert) return jsonError("Sertifikat tidak ditemukan.", 404);

  if (!isParticipantRole(actor.role) && !isHrdRole(actor.role)) {
    return jsonError("Anda tidak memiliki akses ke sertifikat ini.", 403);
  }
  if (isParticipantRole(actor.role)) {
    if (cert.trainee_id !== actor.id) return jsonError("Anda hanya dapat mengunduh sertifikat milik sendiri.", 403);
    if (cert.is_published !== 1) return jsonError("Sertifikat belum diunggah ke halaman trainee.", 404);
  } else if (cert.property_id !== actor.propertyId) {
    return jsonError("Sertifikat berada di properti lain.", 403);
  }

  const accent = /^#[0-9A-Fa-f]{6}$/.test(cert.accent_color ?? "") ? cert.accent_color! : "#00704A";
  const brand = escapeXml(cert.brand ?? "IHG Hotels & Resorts");
  const hotelName = escapeXml(cert.hotel_name ?? cert.property_code ?? "IHG Hotel");
  const traineeName = escapeXml(cert.trainee_name ?? "Trainee");
  const department = escapeXml(cert.trainee_department ?? "—");
  const cohort = escapeXml(cert.trainee_cohort ?? "—");
  const certNumber = escapeXml(cert.certificate_number);
  const hrName = escapeXml(cert.signatory_hr_name || "HRD Manager");
  const gmName = escapeXml(cert.signatory_gm_name || "General Manager");
  const issued = escapeXml(formatDate(cert.issued_at));
  const monogram = escapeXml(initials(cert.brand ?? "IHG"));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1123" height="794" viewBox="0 0 1123 794">
  <rect width="1123" height="794" fill="#F7F8F6"/>
  <rect x="30" y="30" width="1063" height="734" fill="#FFFFFF" stroke="${accent}" stroke-width="2"/>
  <rect x="44" y="44" width="1035" height="706" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="1"/>
  <rect x="30" y="30" width="1063" height="10" fill="${accent}"/>
  <circle cx="561.5" cy="112" r="34" fill="${accent}"/>
  <text x="561.5" y="121" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">${monogram}</text>
  <text x="561.5" y="176" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" letter-spacing="4" fill="#64748B">${brand.toUpperCase()}</text>
  <text x="561.5" y="218" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="34" fill="#1B365D">Sertifikat Penyelesaian</text>
  <text x="561.5" y="244" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" letter-spacing="3" fill="#64748B">LEARNING JOURNEY PROGRAM</text>
  <line x1="430" y1="266" x2="692" y2="266" stroke="${accent}" stroke-width="2"/>
  <text x="561.5" y="300" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="#64748B">Diberikan kepada</text>
  <text x="561.5" y="358" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="48" fill="#1B365D">${traineeName}</text>
  <text x="561.5" y="408" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="14" fill="#1E293B">telah menyelesaikan seluruh rangkaian Learning Journey sebagai</text>
  <text x="561.5" y="434" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" fill="${accent}">${department} · Cohort ${cohort}</text>
  <text x="561.5" y="472" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="24" fill="#1B365D">${hotelName}</text>
  <text x="561.5" y="498" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11" letter-spacing="1" fill="#64748B">IHG HOTELS &amp; RESORTS · LEARNING JOURNEY</text>

  <line x1="205" y1="590" x2="395" y2="590" stroke="#94A3B8" stroke-width="1"/>
  <text x="300" y="616" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="20" fill="#1E293B">${hrName}</text>
  <text x="300" y="634" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11" letter-spacing="1" fill="#64748B">HRD MANAGER</text>

  <line x1="728" y1="590" x2="918" y2="590" stroke="#94A3B8" stroke-width="1"/>
  <text x="823" y="616" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="20" fill="#1E293B">${gmName}</text>
  <text x="823" y="634" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11" letter-spacing="1" fill="#64748B">GENERAL MANAGER</text>

  <text x="561.5" y="686" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11" fill="#64748B">No. Sertifikat: ${certNumber} · Diterbitkan: ${issued}</text>
  <text x="561.5" y="708" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10" fill="#94A3B8">Diterbitkan secara elektronik melalui IHG Learning Journey Tracker</text>
</svg>`;

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "certificate.svg_downloaded",
    targetType: "trainee",
    targetId: cert.trainee_id,
    metadata: { certificate_id: cert.id, certificate_number: cert.certificate_number },
  });

  const filename = `sertifikat-${cert.certificate_number.replace(/[^A-Za-z0-9-]+/g, "-")}.svg`;
  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
