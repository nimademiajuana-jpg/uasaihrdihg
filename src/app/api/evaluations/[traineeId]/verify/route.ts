import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { get, nowIso, run, transaction } from "@/lib/db";
import { getLatestConfirmationForTrainee } from "@/lib/queries";
import { HRD_ROLES, type FinalDecision, type UserRow } from "@/lib/types";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ traineeId: string }> },
) {
  const auth = await requireApiOps(request, HRD_ROLES);
  if (!auth.ok) return auth.response;
  const actor = auth.user;
  const body = (await request.json().catch(() => null)) as
    | { note?: unknown; hrdNote?: unknown }
    | null;
  const noteRaw =
    typeof body?.note === "string"
      ? body.note
      : typeof body?.hrdNote === "string"
        ? body.hrdNote
        : null;
  const { traineeId: traineeIdParam } = await context.params;
  const traineeId = Number(traineeIdParam);
  if (!Number.isInteger(traineeId) || traineeId <= 0) return jsonError("Trainee tidak valid.", 400);

  const trainee = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND role IN ('trainee','probation') AND is_active = 1",
    traineeId,
  );
  if (!trainee || trainee.property_id !== actor.propertyId) {
    return jsonError("Trainee tidak ditemukan pada properti Anda.", 404);
  }

  const confirmation = await getLatestConfirmationForTrainee(traineeId);
  if (!confirmation) {
    return jsonError(
      "Permintaan kelulusan Supervisor Departemen belum ada. Persetujuan HRD belum dapat dilakukan.",
      409,
    );
  }

  const existing = await get<FinalDecision>(
    "SELECT * FROM final_decisions WHERE trainee_id = ?",
    traineeId,
  );
  if (existing?.gm_approved_at) {
    return jsonError("Permintaan telah diputuskan final oleh General Manager.", 409);
  }

  // Klien baru selalu mengirim field `note` (termasuk string kosong). Jika klien lama tidak
  // mengirim field catatan sama sekali, pertahankan catatan HRD yang sudah tersimpan.
  const hrdNote =
    noteRaw !== null ? noteRaw.trim().slice(0, 1000) : (existing?.hrd_note ?? "");

  const now = nowIso();
  await transaction(async () => {
    if (existing) {
      await run(
        `UPDATE final_decisions
         SET hrd_approved_by = ?, hrd_approved_at = ?, hrd_note = ?, updated_at = ?
         WHERE trainee_id = ?`,
        actor.id,
        now,
        hrdNote,
        now,
        traineeId,
      );
    } else {
      await run(
        `INSERT INTO final_decisions
           (property_id, trainee_id, hrd_approved_by, hrd_approved_at, hrd_note,
            gm_approved_by, gm_approved_at, decision, notes, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, '', ?)`,
        actor.propertyId,
        traineeId,
        actor.id,
        now,
        hrdNote,
        now,
      );
    }
    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: "evaluation.hrd_verified",
      targetType: "trainee",
      targetId: traineeId,
      metadata: {
        trainee_id: traineeId,
        confirmation_id: confirmation.id,
        is_partial: confirmation.is_partial,
        hrd_note: hrdNote,
      },
    });
  });

  return NextResponse.json({
    ok: true,
    hrdApprovedAt: now,
    hrdApprovedByName: actor.fullName,
    hrdNote,
  });
}
