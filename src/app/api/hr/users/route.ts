import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import {
  CREATABLE_ROLES,
  DEPARTMENTS,
  HRD_ROLES,
  isParticipantRole,
  isSupervisorRole,
  type Department,
} from "@/lib/types";
import { get, nowIso, run } from "@/lib/db";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

export async function POST(request: NextRequest) {
  const auth = await requireApiOps(request, HRD_ROLES);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as
    | {
        role?: unknown;
        fullName?: unknown;
        username?: unknown;
        email?: unknown;
        department?: unknown;
        cohort?: unknown;
        pin?: unknown;
      }
    | null;

  const role = typeof body?.role === "string" ? body.role : "";
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const rawDepartment = typeof body?.department === "string" ? body.department.trim() : "";
  const cohort = typeof body?.cohort === "string" ? body.cohort.trim().slice(0, 40) : "";
  const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

  if (!CREATABLE_ROLES.includes(role as (typeof CREATABLE_ROLES)[number])) {
    return jsonError("HRD hanya dapat membuat akun dengan role Trainee, Probation, Supervisor Departemen, atau HRD Staff.", 400);
  }
  if (fullName.length < 2 || fullName.length > 100) {
    return jsonError("Nama lengkap harus 2-100 karakter.", 400);
  }
  if (!USERNAME_RE.test(username)) {
    return jsonError("Username harus 3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.", 400);
  }
  if (email && !EMAIL_RE.test(email)) return jsonError("Format email tidak valid.", 400);
  if (!/^\d{6}$/.test(pin)) return jsonError("PIN awal harus 6 digit angka.", 400);

  let department: string | null = null;
  if (isParticipantRole(role) || isSupervisorRole(role)) {
    if (!DEPARTMENTS.includes(rawDepartment as Department)) {
      return jsonError(
        isSupervisorRole(role)
          ? "Departemen wajib dipilih untuk Supervisor Departemen."
          : "Departemen wajib dipilih untuk Trainee atau Probation.",
        400,
      );
    }
    department = rawDepartment;
  } else if (role === "hrd_staff") {
    department = "HRD";
  }
  const storedCohort = isParticipantRole(role) ? cohort || null : null;

  if (await get<{ id: number }>("SELECT id FROM users WHERE lower(username) = ?", username)) {
    return jsonError("Username sudah digunakan.", 409);
  }
  if (email && (await get<{ id: number }>("SELECT id FROM users WHERE lower(email) = ?", email))) {
    return jsonError("Email sudah digunakan.", 409);
  }

  const hash = await bcrypt.hash(pin, 10);
  const now = nowIso();
  const userId = (
    await run(
      `INSERT INTO users
         (property_id, role, email, username, full_name, department, cohort, secret_hash,
          is_anchor_hrd, must_change_pin, is_active, failed_attempts, locked_until, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 1, 0, NULL, ?, ?)`,
      actor.propertyId,
      role,
      email || null,
      username,
      fullName,
      department,
      storedCohort,
      hash,
      now,
      now,
    )
  ).lastInsertRowid;

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "user.created",
    targetType: "user",
    targetId: userId,
    metadata: { username, role, full_name: fullName, department, cohort: storedCohort },
  });

  return NextResponse.json({
    ok: true,
    userId,
    message: "Akun berhasil dibuat. Pengguna wajib mengganti PIN saat login pertama.",
  });
}
