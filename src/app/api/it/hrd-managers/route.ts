import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiIt } from "@/lib/auth";
import { all, get, nowIso, run } from "@/lib/db";
import type { UserRow } from "@/lib/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

export async function POST(request: NextRequest) {
  const auth = await requireApiIt(request);
  if (!auth.ok) return auth.response;
  const itUser = auth.user;
  if (!itUser.selectedPropertyId) return jsonError("Pilih properti terlebih dahulu.", 400);

  const body = (await request.json().catch(() => null)) as
    | { fullName?: unknown; username?: unknown; email?: unknown; pin?: unknown }
    | null;
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

  if (fullName.length < 2 || fullName.length > 100) {
    return jsonError("Nama lengkap harus 2-100 karakter.", 400);
  }
  if (!USERNAME_RE.test(username)) {
    return jsonError("Username harus 3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.", 400);
  }
  if (!EMAIL_RE.test(email)) return jsonError("Format email hotel tidak valid.", 400);
  if (!/^\d{6}$/.test(pin)) return jsonError("PIN awal harus 6 digit angka.", 400);

  if (await get<{ id: number }>("SELECT id FROM users WHERE lower(username) = ?", username)) {
    return jsonError("Username sudah digunakan.", 409);
  }
  if (await get<{ id: number }>("SELECT id FROM users WHERE lower(email) = ?", email)) {
    return jsonError("Email sudah digunakan.", 409);
  }

  const anchor = await get<{ id: number }>(
    "SELECT id FROM users WHERE property_id = ? AND is_anchor_hrd = 1 LIMIT 1",
    itUser.selectedPropertyId,
  );
  const isAnchor = !anchor;
  const hash = await bcrypt.hash(pin, 10);
  const now = nowIso();

  const userId = (
    await run(
      `INSERT INTO users
         (property_id, role, email, username, full_name, department, cohort, secret_hash,
          is_anchor_hrd, must_change_pin, is_active, failed_attempts, locked_until, created_at, updated_at)
       VALUES (?, 'hrd', ?, ?, ?, 'HRD', NULL, ?, ?, 1, 1, 0, NULL, ?, ?)`,
      itUser.selectedPropertyId,
      email,
      username,
      fullName,
      hash,
      isAnchor ? 1 : 0,
      now,
      now,
    )
  ).lastInsertRowid;

  await logAudit({
    propertyId: itUser.selectedPropertyId,
    actorId: itUser.id,
    action: "hrd.created",
    targetType: "user",
    targetId: userId,
    metadata: { username, email, full_name: fullName, is_anchor_hrd: isAnchor },
  });

  return NextResponse.json({
    ok: true,
    userId,
    isAnchorHrd: isAnchor,
    message: isAnchor
      ? "HRD Manager paten berhasil dibuat. Pengguna wajib mengganti PIN saat login pertama."
      : "HRD Manager tambahan berhasil dibuat. Pengguna wajib mengganti PIN saat login pertama.",
  });
}

export async function GET(request: NextRequest) {
  const auth = await requireApiIt(request);
  if (!auth.ok) return auth.response;
  if (!auth.user.selectedPropertyId) return jsonError("Pilih properti terlebih dahulu.", 400);
  const rows = await all<UserRow>(
    "SELECT * FROM users WHERE property_id = ? AND role = 'hrd' ORDER BY is_anchor_hrd DESC, full_name",
    auth.user.selectedPropertyId,
  );
  return NextResponse.json({
    ok: true,
    managers: rows.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      username: row.username,
      email: row.email,
      isAnchorHrd: row.is_anchor_hrd === 1,
      isActive: row.is_active === 1,
      mustChangePin: row.must_change_pin === 1,
    })),
  });
}
