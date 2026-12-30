import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { get, nowIso, run } from "@/lib/db";
import type { CertificateTemplate } from "@/lib/types";

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const PREFIX_RE = /^[A-Z0-9][A-Z0-9/-]{2,30}$/;

export async function PATCH(request: NextRequest) {
  const auth = await requireApiOps(request, ["hrd", "hrd_staff"]);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const hotelName = typeof body?.hotelName === "string" ? body.hotelName.trim() : "";
  const logoUrl = typeof body?.logoUrl === "string" ? body.logoUrl.trim() : "";
  const accentColor = typeof body?.accentColor === "string" ? body.accentColor.trim().toUpperCase() : "";
  const signatoryHrName = typeof body?.signatoryHrName === "string" ? body.signatoryHrName.trim() : "";
  const signatoryGmName = typeof body?.signatoryGmName === "string" ? body.signatoryGmName.trim() : "";
  const certificatePrefix =
    typeof body?.certificatePrefix === "string" ? body.certificatePrefix.trim().toUpperCase() : "";

  if (hotelName.length < 2 || hotelName.length > 120) return jsonError("Nama hotel harus 2-120 karakter.", 400);
  if (!HEX_RE.test(accentColor)) return jsonError("Warna aksen harus format hex, contoh #00704A.", 400);
  if (signatoryHrName.length < 2 || signatoryHrName.length > 100) {
    return jsonError("Nama penandatangan HRD harus 2-100 karakter.", 400);
  }
  if (signatoryGmName.length < 2 || signatoryGmName.length > 100) {
    return jsonError("Nama penandatangan GM harus 2-100 karakter.", 400);
  }
  if (!PREFIX_RE.test(certificatePrefix)) {
    return jsonError("Prefix nomor sertifikat harus 3-31 karakter (huruf, angka, /, atau -).", 400);
  }
  if (
    logoUrl &&
    !(logoUrl.startsWith("https://") || logoUrl.startsWith("http://") || logoUrl.startsWith("/"))
  ) {
    return jsonError("URL logo harus diawali https://, http://, atau / (aset lokal).", 400);
  }
  if (logoUrl.length > 500) return jsonError("URL logo terlalu panjang.", 400);

  const existing = await get<CertificateTemplate>(
    "SELECT * FROM certificate_templates WHERE property_id = ?",
    actor.propertyId,
  );
  const now = nowIso();

  if (existing) {
    await run(
      `UPDATE certificate_templates
       SET hotel_name = ?, logo_url = ?, accent_color = ?, signatory_hr_name = ?, signatory_gm_name = ?,
           certificate_prefix = ?, updated_by = ?, updated_at = ?
       WHERE property_id = ?`,
      hotelName,
      logoUrl,
      accentColor,
      signatoryHrName,
      signatoryGmName,
      certificatePrefix,
      actor.id,
      now,
      actor.propertyId,
    );
  } else {
    await run(
      `INSERT INTO certificate_templates
         (property_id, hotel_name, logo_url, accent_color, signatory_hr_name, signatory_gm_name,
          certificate_prefix, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      actor.propertyId,
      hotelName,
      logoUrl,
      accentColor,
      signatoryHrName,
      signatoryGmName,
      certificatePrefix,
      actor.id,
      now,
    );
  }

  const updated = await get<CertificateTemplate>(
    "SELECT * FROM certificate_templates WHERE property_id = ?",
    actor.propertyId,
  );
  if (!updated) return jsonError("Gagal menyimpan template.", 500);

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "certificate.template_updated",
    targetType: "certificate_template",
    targetId: updated.id,
    metadata: {
      hotel_name: hotelName,
      accent_color: accentColor,
      certificate_prefix: certificatePrefix,
      signatory_hr_name: signatoryHrName,
      signatory_gm_name: signatoryGmName,
      logo_url_set: logoUrl.length > 0,
    },
  });

  return NextResponse.json({ ok: true, template: updated, message: "Template e-sertifikat berhasil disimpan." });
}
