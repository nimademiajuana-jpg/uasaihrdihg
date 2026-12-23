import { NextResponse, type NextRequest } from "next/server";
import { generateAiSummary } from "@/lib/ai";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { RECOMMENDED_ACTIONS } from "@/lib/constants";
import { get, nowIso, run } from "@/lib/db";
import { getLatestConfirmationForTrainee } from "@/lib/queries";
import type { AiSummaryRow, RecommendedAction, UserRow } from "@/lib/types";

async function getSummaryRow(traineeId: number): Promise<AiSummaryRow | null> {
  return (
    (await get<AiSummaryRow>(
      `SELECT ai.*, u.full_name AS override_by_name
       FROM ai_summaries ai
       LEFT JOIN users u ON u.id = ai.override_by
       WHERE ai.trainee_id = ?`,
      traineeId,
    )) ?? null
  );
}

function cleanList(value: unknown, max = 8): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > max) return null;
  const cleaned = value.map((entry) => (typeof entry === "string" ? entry.trim() : ""));
  if (cleaned.some((entry) => entry.length === 0 || entry.length > 500)) return null;
  return cleaned;
}

export async function POST(request: NextRequest) {
  const auth = await requireApiOps(request, ["hrd", "gm"]);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as { traineeId?: unknown } | null;
  const traineeId = Number(body?.traineeId);
  if (!Number.isInteger(traineeId) || traineeId <= 0) return jsonError("Trainee tidak valid.", 400);

  const trainee = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND role = 'trainee' AND is_active = 1",
    traineeId,
  );
  if (!trainee || trainee.property_id !== actor.propertyId) {
    return jsonError("Trainee tidak ditemukan pada properti Anda.", 404);
  }

  const confirmation = await getLatestConfirmationForTrainee(traineeId);
  if (!confirmation) {
    return jsonError(
      "Paket belum dikonfirmasi Duty Manager. AI Auto-Summary hanya dapat dibuat setelah paket dikonfirmasi.",
      409,
    );
  }

  const result = await generateAiSummary(traineeId, actor.id);
  if (!result) return jsonError("Gagal membuat ringkasan AI.", 500);
  const summary = await getSummaryRow(traineeId);
  return NextResponse.json({
    ok: true,
    summary,
    model: result.model,
    usedFallback: result.usedFallback,
    warning: result.warning,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiOps(request, ["hrd", "gm"]);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const traineeId = Number(body?.traineeId);
  if (!Number.isInteger(traineeId) || traineeId <= 0) return jsonError("Trainee tidak valid.", 400);

  const trainee = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND role = 'trainee' AND is_active = 1",
    traineeId,
  );
  if (!trainee || trainee.property_id !== actor.propertyId) {
    return jsonError("Trainee tidak ditemukan pada properti Anda.", 404);
  }

  const existing = await getSummaryRow(traineeId);
  if (!existing) {
    return jsonError("Belum ada ringkasan AI untuk di-override. Buat ringkasan terlebih dahulu.", 404);
  }

  const score = Number(body?.readiness_score);
  if (!Number.isInteger(score) || score < 0 || score > 100) {
    return jsonError("Readiness score harus bilangan bulat 0-100.", 400);
  }
  const action = body?.recommended_action as RecommendedAction;
  if (!RECOMMENDED_ACTIONS.includes(action)) {
    return jsonError("Rekomendasi aksi tidak valid.", 400);
  }
  const strengths = cleanList(body?.strengths);
  const gaps = cleanList(body?.gaps);
  if (!strengths || strengths.length === 0) {
    return jsonError("Strengths wajib berisi 1-8 poin yang valid.", 400);
  }
  if (!gaps || gaps.length === 0) {
    return jsonError("Gaps wajib berisi 1-8 poin yang valid.", 400);
  }
  const summaryText = typeof body?.summary_text === "string" ? body.summary_text.trim() : "";
  if (summaryText.length < 20 || summaryText.length > 2000) {
    return jsonError("Ringkasan naratif harus 20-2000 karakter.", 400);
  }
  const overrideNotes = typeof body?.override_notes === "string" ? body.override_notes.trim() : "";
  if (overrideNotes.length < 5 || overrideNotes.length > 1000) {
    return jsonError("Catatan alasan override wajib diisi (5-1000 karakter).", 400);
  }

  const now = nowIso();
  await run(
    `UPDATE ai_summaries
     SET readiness_score = ?, strengths_json = ?, gaps_json = ?, recommended_action = ?,
         summary_text = ?, override_notes = ?, override_by = ?, is_overridden = 1,
         updated_by = ?, updated_at = ?
     WHERE trainee_id = ?`,
    score,
    JSON.stringify(strengths),
    JSON.stringify(gaps),
    action,
    summaryText,
    overrideNotes,
    actor.id,
    actor.id,
    now,
    traineeId,
  );

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "ai.overridden",
    targetType: "ai_summary",
    targetId: traineeId,
    metadata: {
      trainee_id: traineeId,
      previous_score: existing.readiness_score,
      new_score: score,
      previous_action: existing.recommended_action,
      new_action: action,
      override_notes: overrideNotes,
      actor_role: actor.role,
    },
  });

  const updated = await getSummaryRow(traineeId);
  return NextResponse.json({ ok: true, summary: updated });
}
