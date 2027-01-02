import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { get, nowIso, run, transaction } from "@/lib/db";
import { SUPERVISOR_ROLES, type UserRow } from "@/lib/types";

interface PackageCountsRow {
  total: number;
  filled: number;
  approved: number;
  reviewed: number;
}

interface FinalDecisionMinRow {
  id: number;
  hrd_approved_at: string | null;
  gm_approved_at: string | null;
}

export async function POST(request: NextRequest) {
  const auth = await requireApiOps(request, SUPERVISOR_ROLES);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as
    | { traineeId?: unknown; note?: unknown }
    | null;
  const traineeId = Number(body?.traineeId);
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 600) : "";

  if (!Number.isInteger(traineeId) || traineeId <= 0) {
    return jsonError("Trainee tidak valid.", 400);
  }

  const trainee = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND role IN ('trainee','probation') AND is_active = 1",
    traineeId,
  );
  if (
    !trainee ||
    trainee.property_id !== actor.propertyId ||
    !trainee.department ||
    !actor.department ||
    trainee.department !== actor.department
  ) {
    return jsonError("Trainee berada di luar departemen atau properti Anda.", 403);
  }

  const decision = await get<FinalDecisionMinRow>(
    "SELECT id, hrd_approved_at, gm_approved_at FROM final_decisions WHERE trainee_id = ?",
    traineeId,
  );
  if (decision?.gm_approved_at) {
    return jsonError("Paket telah diputuskan final oleh GM dan permintaan kelulusan tidak dapat diajukan ulang.", 409);
  }

  const counts = await get<PackageCountsRow>(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN s.is_checked = 1 THEN 1 ELSE 0 END), 0) AS filled,
       COALESCE(SUM(CASE WHEN s.approval_status = 'approved' THEN 1 ELSE 0 END), 0) AS approved,
       COALESCE(SUM(CASE WHEN s.approval_status IN ('approved','revision','incomplete') THEN 1 ELSE 0 END), 0) AS reviewed
     FROM modules m
     LEFT JOIN submissions s ON s.module_id = m.id AND s.user_id = ?
     WHERE m.property_id = ? AND m.is_active = 1
       AND (m.scope = 'onboarding' OR (m.scope = 'department' AND m.department = ?))`,
    traineeId,
    actor.propertyId,
    trainee.department,
  );

  const total = Number(counts?.total ?? 0);
  const filled = Number(counts?.filled ?? 0);
  const approved = Number(counts?.approved ?? 0);
  const reviewed = Number(counts?.reviewed ?? 0);

  if (total === 0) return jsonError("Belum ada modul aktif pada paket trainee ini.", 400);
  if (reviewed === 0) {
    return jsonError(
      "Belum ada item yang ditinjau. Setujui, minta revisi, atau tandai belum lengkap minimal satu item sebelum mengajukan permintaan kelulusan.",
      400,
    );
  }

  const isPartial = approved < total || filled < total;
  if (isPartial && note.length < 10) {
    return jsonError(
      "Permintaan kelulusan parsial wajib menyertakan alasan yang jelas (minimal 10 karakter), misalnya karena masa training telah berakhir.",
      400,
    );
  }
  const now = nowIso();

  const result = await transaction(async () => {
    const confirmationId = (
      await run(
        `INSERT INTO journey_confirmations
           (property_id, trainee_id, department, confirmed_by, filled_count, approved_count, total_items,
            is_partial, note, confirmed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        actor.propertyId,
        traineeId,
        trainee.department,
        actor.id,
        filled,
        approved,
        total,
        isPartial ? 1 : 0,
        note,
        now,
      )
    ).lastInsertRowid;

    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: "journey.confirmed",
      targetType: "trainee",
      targetId: traineeId,
      metadata: {
        confirmation_id: confirmationId,
        trainee_id: traineeId,
        department: trainee.department,
        filled_count: filled,
        approved_count: approved,
        total_items: total,
        is_partial: isPartial ? 1 : 0,
        note,
      },
    });

    if (decision && decision.hrd_approved_at) {
      await run(
        `UPDATE final_decisions
         SET hrd_approved_by = NULL, hrd_approved_at = NULL, hrd_note = '', gm_approved_by = NULL,
             gm_approved_at = NULL, decision = NULL, notes = '', updated_at = ?
         WHERE trainee_id = ?`,
        now,
        traineeId,
      );
      await logAudit({
        propertyId: actor.propertyId,
        actorId: actor.id,
        action: "evaluation.reopened",
        targetType: "trainee",
        targetId: traineeId,
        metadata: {
          trainee_id: traineeId,
          reason: "Permintaan kelulusan diajukan ulang oleh Supervisor Departemen",
          confirmation_id: confirmationId,
        },
      });
    }

    return confirmationId;
  });

  return NextResponse.json({
    ok: true,
    confirmation: {
      id: result,
      filledCount: filled,
      approvedCount: approved,
      totalItems: total,
      isPartial,
      confirmedAt: now,
    },
  });
}
