import { logAudit } from "./audit";
import { get, nowIso, run } from "./db";
import { getCertificateTemplate } from "./queries";
import type { CertificateTemplate, Property, UserRow } from "./types";

export interface IssueCertificateResult {
  certificateId: number;
  certificateNumber: string;
  alreadyExisted: boolean;
}

export async function issueCertificateForTrainee(
  traineeId: number,
  actorId: number,
): Promise<IssueCertificateResult> {
  const existing = await get<{ id: number; certificate_number: string }>(
    "SELECT id, certificate_number FROM certificates WHERE trainee_id = ? ORDER BY id ASC LIMIT 1",
    traineeId,
  );
  if (existing) {
    return {
      certificateId: existing.id,
      certificateNumber: existing.certificate_number,
      alreadyExisted: true,
    };
  }

  const trainee = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND role IN ('trainee','probation')",
    traineeId,
  );
  if (!trainee || !trainee.property_id) {
    throw new Error("Trainee tidak ditemukan untuk penerbitan sertifikat.");
  }
  const property = await get<Property>("SELECT * FROM properties WHERE id = ?", trainee.property_id);
  if (!property) throw new Error("Properti trainee tidak ditemukan.");

  let template = await getCertificateTemplate(property.id);
  const now = nowIso();
  if (!template) {
    const inserted = (
      await run(
        `INSERT INTO certificate_templates
           (property_id, hotel_name, logo_url, accent_color, signatory_hr_name, signatory_gm_name,
            certificate_prefix, updated_by, updated_at)
         VALUES (?, ?, '', '#00704A', '', '', ?, ?, ?)`,
        property.id,
        property.hotel_name,
        `IHG-${property.code}/LJ`,
        actorId,
        now,
      )
    ).lastInsertRowid;
    template = (await get<CertificateTemplate>(
      "SELECT * FROM certificate_templates WHERE id = ?",
      inserted,
    )) as CertificateTemplate;
  }

  const year = new Date().getUTCFullYear();
  const prefix = (template.certificate_prefix || `IHG-${property.code}/LJ`).replace(/\/+$/, "");
  const likePattern = `${prefix}/${year}/%`;
  const rows = await get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM certificates WHERE property_id = ? AND certificate_number LIKE ?",
    property.id,
    likePattern,
  );
  let sequence = Number(rows?.n ?? 0) + 1;
  let certificateNumber = `${prefix}/${year}/${String(sequence).padStart(4, "0")}`;
  while (
    await get<{ id: number }>("SELECT id FROM certificates WHERE certificate_number = ?", certificateNumber)
  ) {
    sequence += 1;
    certificateNumber = `${prefix}/${year}/${String(sequence).padStart(4, "0")}`;
  }

  const issuedAt = nowIso();
  const certificateId = (
    await run(
      `INSERT INTO certificates (property_id, trainee_id, template_id, certificate_number, issued_at, is_published)
       VALUES (?, ?, ?, ?, ?, 0)`,
      property.id,
      traineeId,
      template.id,
      certificateNumber,
      issuedAt,
    )
  ).lastInsertRowid;

  await logAudit({
    propertyId: property.id,
    actorId,
    action: "certificate.issued",
    targetType: "trainee",
    targetId: traineeId,
    metadata: {
      trainee_id: traineeId,
      certificate_id: certificateId,
      certificate_number: certificateNumber,
      template_id: template.id,
    },
    createdAt: issuedAt,
  });

  return { certificateId, certificateNumber, alreadyExisted: false };
}
