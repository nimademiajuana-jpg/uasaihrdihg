import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { get, nowIso, run } from "@/lib/db";
import { HRD_ROLES, OPS_ROLES, type UserRow } from "@/lib/types";

async function hasRelatedRecords(userId: number): Promise<boolean> {
  const row = await get<{ c: number }>(
    `SELECT
       (SELECT COUNT(*) FROM submissions WHERE user_id = ?) +
       (SELECT COUNT(*) FROM submissions WHERE approved_by = ?) +
       (SELECT COUNT(*) FROM journey_confirmations WHERE trainee_id = ? OR confirmed_by = ?) +
       (SELECT COUNT(*) FROM final_decisions WHERE trainee_id = ? OR hrd_approved_by = ? OR gm_approved_by = ?) +
       (SELECT COUNT(*) FROM certificates WHERE trainee_id = ?) AS c`,
    userId,
    userId,
    userId,
    userId,
    userId,
    userId,
    userId,
    userId,
  );
  return Number(row?.c ?? 0) > 0;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const opsAuth = await requireApiOps(request, HRD_ROLES);
  if (!opsAuth.ok) return opsAuth.response;
  const actor = opsAuth.user;

  const { id: idParam } = await context.params;
  const targetId = Number(idParam);
  if (!Number.isInteger(targetId) || targetId <= 0) return jsonError("Akun tidak valid.", 400);

  const body = (await request.json().catch(() => null)) as
    | { action?: unknown; pin?: unknown; isActive?: unknown }
    | null;
  const action = typeof body?.action === "string" ? body.action : "";

  const target = await get<UserRow>("SELECT * FROM users WHERE id = ?", targetId);
  if (!target) return jsonError("Akun tidak ditemukan.", 404);

  if (target.property_id !== actor.propertyId || !OPS_ROLES.includes(target.role)) {
    return jsonError("Akun berada di luar properti Anda.", 403);
  }
  if (target.role === "gm") {
    return jsonError("Akun General Manager paten dan tidak berada di bawah kewenangan HRD.", 403);
  }
  if (target.id === actor.id) {
    return jsonError("Gunakan halaman Pengaturan untuk mengganti PIN Anda sendiri.", 403);
  }

  const now = nowIso();

  if (action === "reset_pin") {
    const pin = typeof body?.pin === "string" ? body.pin.trim() : "";
    if (!/^\d{6}$/.test(pin)) return jsonError("PIN sementara harus 6 digit angka.", 400);
    const hash = await bcrypt.hash(pin, 10);
    await run(
      `UPDATE users
       SET secret_hash = ?, must_change_pin = 1, failed_attempts = 0, locked_until = NULL, updated_at = ?
       WHERE id = ?`,
      hash,
      now,
      target.id,
    );
    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: "auth.pin_reset_by_hrd",
      targetType: "user",
      targetId: target.id,
      metadata: { username: target.username, role: target.role, must_change_pin: true },
    });
    return NextResponse.json({
      ok: true,
      message: "PIN sementara berhasil direset. Pengguna wajib mengganti PIN saat login berikutnya.",
    });
  }

  if (action === "set_active") {
    if (typeof body?.isActive !== "boolean") return jsonError("Status aktif tidak valid.", 400);
    await run("UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?", body.isActive ? 1 : 0, now, target.id);
    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: body.isActive ? "user.activated" : "user.deactivated",
      targetType: "user",
      targetId: target.id,
      metadata: { username: target.username, role: target.role, is_anchor_hrd: target.is_anchor_hrd === 1 },
    });
    return NextResponse.json({
      ok: true,
      message: body.isActive ? "Akun diaktifkan." : "Akun dinonaktifkan.",
    });
  }

  if (action === "delete") {
    if (target.is_anchor_hrd === 1 || target.role === "hrd") {
      return jsonError(
        "HRD Manager paten tidak dapat dihapus. Gunakan reset PIN atau nonaktifkan akun bila perlu.",
        403,
      );
    }
    if (await hasRelatedRecords(target.id)) {
      return jsonError(
        "Akun memiliki riwayat Learning Journey atau persetujuan. Nonaktifkan akun alih-alih menghapus.",
        409,
      );
    }
    await run("DELETE FROM users WHERE id = ?", target.id);
    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: "user.deleted",
      targetType: "user",
      targetId: target.id,
      metadata: { username: target.username, role: target.role, full_name: target.full_name },
    });
    return NextResponse.json({ ok: true, message: "Akun dihapus." });
  }

  return jsonError("Aksi tidak dikenal.", 400);
}
