import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { run } from "@/lib/db";
import { getCertificateById } from "@/lib/queries";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiOps(request, ["hrd", "hrd_staff"]);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const { id: idParam } = await context.params;
  const certificateId = Number(idParam);
  if (!Number.isInteger(certificateId) || certificateId <= 0) {
    return jsonError("Sertifikat tidak valid.", 400);
  }

  const cert = await getCertificateById(certificateId);
  if (!cert) return jsonError("Sertifikat tidak ditemukan.", 404);
  if (cert.property_id !== actor.propertyId) {
    return jsonError("Sertifikat berada di properti lain.", 403);
  }

  if (cert.is_published === 1) {
    return NextResponse.json({
      ok: true,
      alreadyPublished: true,
      message: "Sertifikat sudah diunggah ke halaman trainee.",
    });
  }

  await run(
    "UPDATE certificates SET is_published = 1 WHERE id = ? AND property_id = ?",
    cert.id,
    actor.propertyId,
  );

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "certificate.uploaded",
    targetType: "trainee",
    targetId: cert.trainee_id,
    metadata: {
      certificate_id: cert.id,
      certificate_number: cert.certificate_number,
    },
  });

  return NextResponse.json({
    ok: true,
    alreadyPublished: false,
    message: "Sertifikat berhasil diunggah dan kini tampil di halaman trainee.",
  });
}
