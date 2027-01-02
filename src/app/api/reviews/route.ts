import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { get, nowIso, run } from "@/lib/db";
import { SUPERVISOR_ROLES, type ApprovalStatus, type ModuleRow, type UserRow } from "@/lib/types";

interface SubmissionRow {
  id: number;
  user_id: number;
  module_id: number;
  is_checked: number;
  notes: string;
  approval_status: ApprovalStatus;
  approval_note: string;
  approved_by: number | null;
  approved_at: string | null;
  autosaved_at: string | null;
}

const REVIEW_STATUSES: ApprovalStatus[] = ["approved", "revision", "incomplete"];

export async function POST(request: NextRequest) {
  const auth = await requireApiOps(request, SUPERVISOR_ROLES);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as
    | { traineeId?: unknown; moduleId?: unknown; status?: unknown; note?: unknown }
    | null;
  const traineeId = Number(body?.traineeId);
  const moduleId = Number(body?.moduleId);
  const status = body?.status as ApprovalStatus;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) : "";

  if (!Number.isInteger(traineeId) || !Number.isInteger(moduleId)) {
    return jsonError("Trainee atau modul tidak valid.", 400);
  }
  if (!REVIEW_STATUSES.includes(status)) {
    return jsonError("Status tinjauan harus approved, revision, atau incomplete.", 400);
  }

  const trainee = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND role IN ('trainee','probation') AND is_active = 1",
    traineeId,
  );
  if (
    !trainee ||
    trainee.property_id !== actor.propertyId ||
    !actor.department ||
    trainee.department !== actor.department
  ) {
    return jsonError("Trainee berada di luar departemen atau properti Anda.", 403);
  }

  const decided = await get<{ gm_approved_at: string | null }>(
    "SELECT gm_approved_at FROM final_decisions WHERE trainee_id = ?",
    traineeId,
  );
  if (decided?.gm_approved_at) {
    return jsonError("Paket telah ditandatangani GM. Tinjauan tidak dapat diubah.", 409);
  }

  const moduleRow = await get<ModuleRow>(
    "SELECT * FROM modules WHERE id = ? AND property_id = ? AND is_active = 1",
    moduleId,
    trainee.property_id,
  );
  const allowedScope =
    moduleRow &&
    (moduleRow.scope === "onboarding" ||
      (moduleRow.scope === "department" && moduleRow.department === trainee.department));
  if (!moduleRow || !allowedScope) {
    return jsonError("Modul bukan bagian dari paket trainee ini.", 404);
  }

  const existing = await get<SubmissionRow>(
    "SELECT * FROM submissions WHERE user_id = ? AND module_id = ?",
    traineeId,
    moduleId,
  );
  const now = nowIso();
  const previousStatus = existing?.approval_status ?? "draft";

  if (existing) {
    await run(
      `UPDATE submissions
       SET approval_status = ?, approval_note = ?, approved_by = ?, approved_at = ?, autosaved_at = ?
       WHERE id = ?`,
      status,
      note,
      actor.id,
      now,
      now,
      existing.id,
    );
  } else {
    await run(
      `INSERT INTO submissions
         (user_id, module_id, is_checked, notes, approval_status, approval_note, approved_by, approved_at, autosaved_at)
       VALUES (?, ?, 0, '', ?, ?, ?, ?, ?)`,
      traineeId,
      moduleId,
      status,
      note,
      actor.id,
      now,
      now,
    );
  }

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "submission.reviewed",
    targetType: "trainee",
    targetId: traineeId,
    metadata: {
      trainee_id: traineeId,
      module_id: moduleId,
      module_title: moduleRow.title,
      status,
      note,
      previous_status: previousStatus,
    },
  });

  return NextResponse.json({
    ok: true,
    approvalStatus: status,
    approvalNote: note,
    approvedAt: now,
    approvedByName: actor.fullName,
    approvalReset: false,
  });
}
