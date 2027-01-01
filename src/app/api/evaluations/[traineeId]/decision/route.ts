import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { issueCertificateForTrainee } from "@/lib/certificates";
import { DECISION_LABELS } from "@/lib/constants";
import { get, nowIso, run, transaction } from "@/lib/db";
import { getLatestConfirmationForTrainee } from "@/lib/queries";
import type { Decision, FinalDecision, UserRow } from "@/lib/types";

const DECISIONS: Decision[] = ["lanjut_kontrak", "perpanjang_probation", "tidak_dilanjutkan"];

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ traineeId: string }> },
) {
  const auth = await requireApiOps(request, ["gm"]);
  if (!auth.ok) return auth.response;
  const actor = auth.user;
  const { traineeId: traineeIdParam } = await context.params;
  const traineeId = Number(traineeIdParam);
  if (!Number.isInteger(traineeId) || traineeId <= 0) return jsonError("Trainee tidak valid.", 400);

  const body = (await request.json().catch(() => null)) as
    | { decision?: unknown; notes?: unknown }
    | null;
  const decision = body?.decision as Decision;
  const notes = typeof body?.notes === "string" ? body.notes.trim().slice(0, 1200) : "";
  if (!DECISIONS.includes(decision)) {
    return jsonError("Keputusan akhir tidak valid.", 400);
  }

  const trainee = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND role IN ('trainee','probation') AND is_active = 1",
    traineeId,
  );
  if (!trainee || trainee.property_id !== actor.propertyId) {
    return jsonError("Trainee tidak ditemukan pada properti Anda.", 404);
  }

  const confirmation = await getLatestConfirmationForTrainee(traineeId);
  if (!confirmation) {
    return jsonError("Permintaan kelulusan Supervisor Departemen belum ada.", 409);
  }

  const existing = await get<FinalDecision>(
    "SELECT * FROM final_decisions WHERE trainee_id = ?",
    traineeId,
  );
  if (!existing?.hrd_approved_at) {
    return jsonError(
      "HRD harus menyetujui permintaan kelulusan Supervisor Departemen sebelum keputusan final GM.",
      409,
    );
  }

  const now = nowIso();
  const result = await transaction(async () => {
    if (existing) {
      await run(
        `UPDATE final_decisions
         SET gm_approved_by = ?, gm_approved_at = ?, decision = ?, notes = ?, updated_at = ?
         WHERE trainee_id = ?`,
        actor.id,
        now,
        decision,
        notes,
        now,
        traineeId,
      );
    } else {
      await run(
        `INSERT INTO final_decisions
           (property_id, trainee_id, hrd_approved_by, hrd_approved_at, gm_approved_by, gm_approved_at,
            decision, notes, updated_at)
         VALUES (?, ?, NULL, NULL, ?, ?, ?, ?, ?)`,
        actor.propertyId,
        traineeId,
        actor.id,
        now,
        decision,
        notes,
        now,
      );
    }

    const certificate = await issueCertificateForTrainee(traineeId, actor.id);

    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: "evaluation.finalized",
      targetType: "trainee",
      targetId: traineeId,
      metadata: {
        trainee_id: traineeId,
        confirmation_id: confirmation.id,
        decision,
        decision_label: DECISION_LABELS[decision],
        notes,
        certificate_id: certificate.certificateId,
        certificate_number: certificate.certificateNumber,
        was_redecision: Boolean(existing.gm_approved_at),
      },
    });

    return certificate;
  });

  return NextResponse.json({
    ok: true,
    certificateId: result.certificateId,
    certificateNumber: result.certificateNumber,
    certificateAlreadyExisted: result.alreadyExisted,
    decision,
    gmApprovedAt: now,
  });
}
