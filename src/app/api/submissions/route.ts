import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { get, nowIso, run } from "@/lib/db";
import { PARTICIPANT_ROLES, type ModuleRow } from "@/lib/types";

interface SubmissionRow {
  id: number;
  user_id: number;
  module_id: number;
  is_checked: number;
  notes: string;
  approval_status: "draft" | "submitted" | "approved" | "revision" | "incomplete";
  approval_note: string;
  approved_by: number | null;
  approved_at: string | null;
  autosaved_at: string | null;
}

export async function POST(request: NextRequest) {
  const auth = await requireApiOps(request, PARTICIPANT_ROLES);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as
    | { moduleId?: unknown; isChecked?: unknown; notes?: unknown }
    | null;
  const moduleId = Number(body?.moduleId);
  if (!Number.isInteger(moduleId) || moduleId <= 0) return jsonError("Modul tidak valid.", 400);
  if (typeof body?.isChecked !== "boolean") return jsonError("Status centang tidak valid.", 400);
  const isChecked = body.isChecked;
  const notes = typeof body?.notes === "string" ? body.notes.slice(0, 2000) : "";

  const moduleRow = await get<ModuleRow>("SELECT * FROM modules WHERE id = ? AND is_active = 1", moduleId);
  if (!moduleRow || moduleRow.property_id !== actor.propertyId) {
    return jsonError("Modul tidak ditemukan pada properti Anda.", 404);
  }
  const allowedScope =
    moduleRow.scope === "onboarding" ||
    (moduleRow.scope === "department" && moduleRow.department === actor.department);
  if (!allowedScope) {
    return jsonError("Modul ini bukan bagian dari checklist Anda.", 403);
  }

  const decided = await get<{ gm_approved_at: string | null }>(
    "SELECT gm_approved_at FROM final_decisions WHERE trainee_id = ?",
    actor.id,
  );
  if (decided?.gm_approved_at) {
    return jsonError("Checklist telah difinalisasi oleh General Manager dan tidak dapat diubah.", 409);
  }

  const existing = await get<SubmissionRow>(
    "SELECT * FROM submissions WHERE user_id = ? AND module_id = ?",
    actor.id,
    moduleId,
  );
  const now = nowIso();
  const isEmpty = !isChecked && notes.trim() === "";

  if (!existing) {
    const status = isEmpty ? "draft" : "submitted";
    await run(
      `INSERT INTO submissions
         (user_id, module_id, is_checked, notes, approval_status, approval_note, approved_by, approved_at, autosaved_at)
       VALUES (?, ?, ?, ?, ?, '', NULL, NULL, ?)`,
      actor.id,
      moduleId,
      isChecked ? 1 : 0,
      notes,
      status,
      now,
    );
    return NextResponse.json({
      ok: true,
      approvalStatus: status,
      approvalNote: "",
      approvedAt: null,
      approvedByName: null,
      autosavedAt: now,
      approvalReset: false,
    });
  }

  const contentChanged = existing.is_checked !== (isChecked ? 1 : 0) || existing.notes !== notes;
  if (!contentChanged) {
    await run("UPDATE submissions SET autosaved_at = ? WHERE id = ?", now, existing.id);
    return NextResponse.json({
      ok: true,
      approvalStatus: existing.approval_status,
      approvalNote: existing.approval_note,
      approvedAt: existing.approved_at,
      approvedByName: null,
      autosavedAt: now,
      approvalReset: false,
    });
  }

  const wasReviewed = ["approved", "revision", "incomplete"].includes(existing.approval_status);
  const nextStatus = isEmpty ? "draft" : "submitted";
  const resetApproval = wasReviewed;

  if (resetApproval) {
    await run(
      `UPDATE submissions
       SET is_checked = ?, notes = ?, approval_status = ?, approval_note = '',
           approved_by = NULL, approved_at = NULL, autosaved_at = ?
       WHERE id = ?`,
      isChecked ? 1 : 0,
      notes,
      nextStatus,
      now,
      existing.id,
    );
    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: "submission.updated_by_trainee",
      targetType: "submission",
      targetId: existing.id,
      metadata: {
        trainee_id: actor.id,
        module_id: moduleId,
        approval_reset: true,
        previous_status: existing.approval_status,
        new_status: nextStatus,
      },
    });
  } else {
    await run(
      "UPDATE submissions SET is_checked = ?, notes = ?, approval_status = ?, autosaved_at = ? WHERE id = ?",
      isChecked ? 1 : 0,
      notes,
      nextStatus,
      now,
      existing.id,
    );
  }

  return NextResponse.json({
    ok: true,
    approvalStatus: nextStatus,
    approvalNote: "",
    approvedAt: null,
    approvedByName: null,
    autosavedAt: now,
    approvalReset: resetApproval,
  });
}
