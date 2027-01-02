import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { setOpsSessionCookie } from "@/lib/auth";
import { LOCKOUT_MINUTES, MAX_FAILED_ATTEMPTS } from "@/lib/constants";
import { get, nowIso, run } from "@/lib/db";
import { homePathForRole } from "@/lib/navigation";
import type { UserRow } from "@/lib/types";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as
    | { username?: unknown; pin?: unknown }
    | null;
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

  if (!username || !/^\d{6}$/.test(pin)) {
    return NextResponse.json(
      { ok: false, error: "Username dan PIN 6 digit wajib diisi." },
      { status: 400 },
    );
  }

  const user = await get<UserRow>(
    "SELECT * FROM users WHERE lower(username) = ? AND role IN ('hrd','gm','hrd_staff','supervisor','trainee','probation')",
    username,
  );

  if (!user) {
    await logAudit({
      propertyId: null,
      actorId: null,
      action: "auth.login_failed",
      targetType: "user",
      targetId: null,
      metadata: { username, reason: "unknown_account" },
    });
    return NextResponse.json({ ok: false, error: "Username atau PIN salah." }, { status: 401 });
  }

  const now = Date.now();
  if (user.locked_until) {
    const lockedUntilMs = new Date(user.locked_until).getTime();
    if (lockedUntilMs > now) {
      const minutesLeft = Math.max(1, Math.ceil((lockedUntilMs - now) / 60_000));
      await logAudit({
        propertyId: user.property_id,
        actorId: null,
        action: "auth.login_locked",
        targetType: "user",
        targetId: user.id,
        metadata: { username, reason: "masih_terkunci", minutes_left: minutesLeft },
      });
      return NextResponse.json(
        {
          ok: false,
          error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${minutesLeft} menit.`,
        },
        { status: 429 },
      );
    }
    // Lockout sudah berakhir: mulai hitungan baru.
    await run(
      "UPDATE users SET failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?",
      nowIso(),
      user.id,
    );
    user.failed_attempts = 0;
    user.locked_until = null;
  }

  if (user.is_active !== 1) {
    await logAudit({
      propertyId: user.property_id,
      actorId: null,
      action: "auth.login_failed",
      targetType: "user",
      targetId: user.id,
      metadata: { username, reason: "inactive_account" },
    });
    return NextResponse.json(
      { ok: false, error: "Akun dinonaktifkan. Hubungi HRD properti Anda." },
      { status: 403 },
    );
  }

  const valid = await bcrypt.compare(pin, user.secret_hash);
  if (!valid) {
    const attempts = user.failed_attempts + 1;
    if (attempts >= MAX_FAILED_ATTEMPTS) {
      const lockedUntil = new Date(now + LOCKOUT_MINUTES * 60_000).toISOString();
      await run(
        "UPDATE users SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE id = ?",
        attempts,
        lockedUntil,
        nowIso(),
        user.id,
      );
      await logAudit({
        propertyId: user.property_id,
        actorId: null,
        action: "auth.login_locked",
        targetType: "user",
        targetId: user.id,
        metadata: { username, reason: "pin_salah_berulang", attempts, lockout_minutes: LOCKOUT_MINUTES },
      });
      return NextResponse.json(
        {
          ok: false,
          error: `Terlalu banyak percobaan gagal. Akun dikunci sementara selama ${LOCKOUT_MINUTES} menit.`,
        },
        { status: 429 },
      );
    }
    await run(
      "UPDATE users SET failed_attempts = ?, updated_at = ? WHERE id = ?",
      attempts,
      nowIso(),
      user.id,
    );
    await logAudit({
      propertyId: user.property_id,
      actorId: null,
      action: "auth.login_failed",
      targetType: "user",
      targetId: user.id,
      metadata: { username, reason: "pin_salah", attempts },
    });
    return NextResponse.json({ ok: false, error: "Username atau PIN salah." }, { status: 401 });
  }

  await Promise.all([
    run(
      "UPDATE users SET failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?",
      nowIso(),
      user.id,
    ),
    logAudit({
      propertyId: user.property_id,
      actorId: user.id,
      action: "auth.login_success",
      targetType: "user",
      targetId: user.id,
      metadata: { username, role: user.role },
    }),
  ]);

  await setOpsSessionCookie(user);

  return NextResponse.json({
    ok: true,
    redirect:
      user.must_change_pin === 1
        ? "/settings"
        : homePathForRole(user.role, user.department),
    mustChangePin: user.must_change_pin === 1,
  });
}
