import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps, setOpsSessionCookie } from "@/lib/auth";
import { get, nowIso, run } from "@/lib/db";
import { homePathForRole } from "@/lib/navigation";
import type { UserRow } from "@/lib/types";

export async function POST(request: NextRequest) {
  const auth = await requireApiOps(request, undefined, { allowMustChangePin: true });
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as
    | { oldPin?: unknown; newPin?: unknown; confirmPin?: unknown }
    | null;
  const oldPin = typeof body?.oldPin === "string" ? body.oldPin.trim() : "";
  const newPin = typeof body?.newPin === "string" ? body.newPin.trim() : "";
  const confirmPin = typeof body?.confirmPin === "string" ? body.confirmPin.trim() : "";

  if (!/^\d{6}$/.test(oldPin) || !/^\d{6}$/.test(newPin)) {
    return jsonError("PIN lama dan PIN baru harus 6 digit angka.", 400);
  }
  if (newPin !== confirmPin) {
    return jsonError("Konfirmasi PIN baru tidak sama.", 400);
  }
  if (newPin === oldPin) {
    return jsonError("PIN baru tidak boleh sama dengan PIN lama.", 400);
  }
  if (/^(\d)\1{5}$/.test(newPin) || ["123456", "654321", "000000", "111111"].includes(newPin)) {
    return jsonError("PIN baru terlalu mudah ditebak. Gunakan kombinasi 6 digit lain.", 400);
  }

  const row = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND is_active = 1 AND role IN ('hrd','gm','hrd_staff','supervisor','trainee','probation')",
    actor.id,
  );
  if (!row) return jsonError("Akun tidak ditemukan.", 404);

  const valid = await bcrypt.compare(oldPin, row.secret_hash);
  if (!valid) return jsonError("PIN lama tidak sesuai.", 400);

  const hash = await bcrypt.hash(newPin, 10);
  const now = nowIso();
  await run(
    `UPDATE users
     SET secret_hash = ?, must_change_pin = 0, failed_attempts = 0, locked_until = NULL, updated_at = ?
     WHERE id = ?`,
    hash,
    now,
    row.id,
  );

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "auth.pin_changed",
    targetType: "user",
    targetId: actor.id,
    metadata: { username: actor.username, role: actor.role, was_forced: actor.mustChangePin },
  });

  const updated = await get<UserRow>("SELECT * FROM users WHERE id = ?", row.id);
  if (updated) await setOpsSessionCookie(updated);

  return NextResponse.json({
    ok: true,
    redirect: homePathForRole(actor.role, actor.department),
  });
}
