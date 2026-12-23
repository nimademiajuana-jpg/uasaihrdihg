import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiIt, requireApiOps } from "@/lib/auth";
import { get, nowIso, run } from "@/lib/db";
import type { OpsSessionUser, UserRow } from "@/lib/types";

async function hasRelatedRecords(userId: number): Promise<boolean> {
  const row = await get<{ c: number }>(
    `SELECT
       (SELECT COUNT(*) FROM submissions WHERE user_id = ?) +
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
  );
  return Number(row?.c ?? 0) > 0;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const itAuth = await requireApiIt(request);
  let opsUser: OpsSessionUser | null = null;
  if (!itAuth.ok) {
    const opsAuth = await requireApiOps(request, ["hrd"]);
    if (!opsAuth.ok) return opsAuth.response;
    opsUser = opsAuth.user;
  }

  const { id: idParam } = await context.params;
  const targetId = Number(idParam);
  if (!Number.isInteger(targetId) || targetId <= 0) return jsonError("Akun tidak valid.", 400);

  const body = (await request.json().catch(() => null)) as
    | { action?: unknown; pin?: unknown; isActive?: unknown }
    | null;
  const action = typeof body?.action === "string" ? body.action : "";

  const target = await get<UserRow>("SELECT * FROM users WHERE id = ?", targetId);
  if (!target) return jsonError("Akun tidak ditemukan.", 404);

  const now = nowIso();

  // ================= Jalur IT =================
  if (itAuth.ok) {
    const itUser = itAuth.user;
    if (!itUser.selectedPropertyId) {
      return jsonError("Pilih properti terlebih dahulu.", 400);
    }
    if (target.role === "it") {
      return jsonError("Akun portal IT tidak dapat dikelola dari halaman ini.", 403);
    }
    if (target.property_id !== itUser.selectedPropertyId) {
      return jsonError("Akun berada di luar properti yang sedang dipilih.", 403);
    }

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
        propertyId: target.property_id,
        actorId: itUser.id,
        action: "auth.pin_reset_by_it",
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
        propertyId: target.property_id,
        actorId: itUser.id,
        action: body.isActive ? "user.activated_by_it" : "user.deactivated_by_it",
        targetType: "user",
        targetId: target.id,
        metadata: { username: target.username, role: target.role, is_anchor_hrd: target.is_anchor_hrd === 1 },
      });
      return NextResponse.json({
        ok: true,
        message: body.isActive ? "Akun diaktifkan." : "Akun dinonaktifkan. Sesi aktif pengguna akan langsung ditolak.",
      });
    }

    if (action === "delete") {
      if (target.is_anchor_hrd === 1) {
        return jsonError(
          "HRD Manager paten tidak dapat dihapus oleh role mana pun. Gunakan reset kredensial atau nonaktifkan.",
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
        propertyId: target.property_id,
        actorId: itUser.id,
        action: "user.deleted_by_it",
        targetType: "user",
        targetId: target.id,
        metadata: { username: target.username, role: target.role, full_name: target.full_name },
      });
      return NextResponse.json({ ok: true, message: "Akun dihapus." });
    }

    return jsonError("Aksi tidak dikenal.", 400);
  }

  // ================= Jalur HRD =================
  const actor = opsUser;
  if (!actor) return jsonError("Akses ditolak.", 403);
  if (target.property_id !== actor.propertyId || target.role === "it") {
    return jsonError("Akun berada di luar properti Anda.", 403);
  }
  if (target.id === actor.id) {
    return jsonError("Gunakan halaman Pengaturan untuk mengganti PIN Anda sendiri.", 403);
  }
  if (target.is_anchor_hrd === 1) {
    return jsonError(
      "Akun HRD Manager paten dilindungi. Hanya portal IT yang dapat mereset kredensial atau menonaktifkannya.",
      403,
    );
  }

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
      metadata: { username: target.username, role: target.role },
    });
    return NextResponse.json({
      ok: true,
      message: body.isActive ? "Akun diaktifkan." : "Akun dinonaktifkan.",
    });
  }

  if (action === "delete") {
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
