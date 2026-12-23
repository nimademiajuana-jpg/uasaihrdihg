import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { setItSessionCookie } from "@/lib/auth";
import { LOCKOUT_MINUTES, MAX_FAILED_ATTEMPTS } from "@/lib/constants";
import { get, nowIso, run } from "@/lib/db";
import type { UserRow } from "@/lib/types";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as
    | { email?: unknown; password?: unknown }
    | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json({ ok: false, error: "Email hotel dan kata sandi wajib diisi." }, { status: 400 });
  }

  const user = await get<UserRow>("SELECT * FROM users WHERE lower(email) = ? AND role = 'it'", email);

  if (!user) {
    await logAudit({
      propertyId: null,
      actorId: null,
      action: "auth.it_login_failed",
      targetType: "user",
      targetId: null,
      metadata: { email, reason: "unknown_account" },
    });
    return NextResponse.json({ ok: false, error: "Email atau kata sandi salah." }, { status: 401 });
  }

  const now = Date.now();
  if (user.locked_until) {
    const lockedUntilMs = new Date(user.locked_until).getTime();
    if (lockedUntilMs > now) {
      const minutesLeft = Math.max(1, Math.ceil((lockedUntilMs - now) / 60_000));
      return NextResponse.json(
        { ok: false, error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${minutesLeft} menit.` },
        { status: 429 },
      );
    }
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
      propertyId: null,
      actorId: null,
      action: "auth.it_login_failed",
      targetType: "user",
      targetId: user.id,
      metadata: { email, reason: "inactive_account" },
    });
    return NextResponse.json({ ok: false, error: "Akun IT dinonaktifkan." }, { status: 403 });
  }

  const valid = await bcrypt.compare(password, user.secret_hash);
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
        propertyId: null,
        actorId: null,
        action: "auth.it_login_locked",
        targetType: "user",
        targetId: user.id,
        metadata: { email, attempts, lockout_minutes: LOCKOUT_MINUTES },
      });
      return NextResponse.json(
        {
          ok: false,
          error: `Terlalu banyak percobaan gagal. Akun dikunci sementara selama ${LOCKOUT_MINUTES} menit.`,
        },
        { status: 429 },
      );
    }
    await run("UPDATE users SET failed_attempts = ?, updated_at = ? WHERE id = ?", attempts, nowIso(), user.id);
    await logAudit({
      propertyId: null,
      actorId: null,
      action: "auth.it_login_failed",
      targetType: "user",
      targetId: user.id,
      metadata: { email, reason: "wrong_password", attempts },
    });
    return NextResponse.json({ ok: false, error: "Email atau kata sandi salah." }, { status: 401 });
  }

  await run(
    "UPDATE users SET failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?",
    nowIso(),
    user.id,
  );

  await logAudit({
    propertyId: null,
    actorId: user.id,
    action: "auth.it_login_success",
    targetType: "user",
    targetId: user.id,
    metadata: { email },
  });

  await setItSessionCookie(user, null);

  return NextResponse.json({ ok: true, redirect: "/it/hotels" });
}
