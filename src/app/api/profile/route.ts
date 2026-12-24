import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { nowIso, run } from "@/lib/db";

const GENDERS = new Set(["Male", "Female"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!DATE_RE.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return trimmed;
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiOps(request, ["trainee"]);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonError("Data profil tidak valid.", 400);

  const genderRaw = cleanText(body.gender, 16);
  if (genderRaw && !GENDERS.has(genderRaw)) {
    return jsonError("Pilihan gender tidak valid.", 400);
  }
  const address = cleanText(body.address, 255) || null;
  const birthDate = cleanDate(body.birthDate);
  const trainingStartDate = cleanDate(body.trainingStartDate);
  const trainingEndDate = cleanDate(body.trainingEndDate);

  if (
    (body.birthDate && !birthDate) ||
    (body.trainingStartDate && !trainingStartDate) ||
    (body.trainingEndDate && !trainingEndDate)
  ) {
    return jsonError("Format tanggal tidak valid.", 400);
  }
  if (trainingStartDate && trainingEndDate && trainingEndDate < trainingStartDate) {
    return jsonError("Tanggal selesai training tidak boleh lebih awal dari tanggal mulai.", 400);
  }

  await run(
    `UPDATE users
     SET gender = ?, address = ?, birth_date = ?, training_start_date = ?, training_end_date = ?, updated_at = ?
     WHERE id = ? AND role = 'trainee'`,
    genderRaw || null,
    address,
    birthDate,
    trainingStartDate,
    trainingEndDate,
    nowIso(),
    actor.id,
  );

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "profile.updated",
    targetType: "user",
    targetId: actor.id,
    metadata: { username: actor.username, role: actor.role },
  });

  return NextResponse.json({ ok: true });
}
