import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
import { cache } from "react";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "./constants";
import { get } from "./db";
import {
  signSessionToken,
  verifySessionToken,
  type SessionClaims,
} from "./session";
import {
  OPS_ROLES,
  type OpsRole,
  type OpsSessionUser,
  type Property,
  type Role,
  type UserRow,
} from "./types";

const secureCookies = process.env.NODE_ENV === "production";

export async function setOpsSessionCookie(user: UserRow): Promise<void> {
  const token = await signSessionToken(
    {
      kind: "ops",
      uid: user.id,
      role: user.role,
      pid: user.property_id,
      name: user.full_name,
      department: user.department,
      mcp: user.must_change_pin === 1,
    },
    SESSION_TTL_SECONDS,
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearOpsSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getPropertyById(id: number | null | undefined): Promise<Property | null> {
  if (!id) return null;
  return (await get<Property>("SELECT * FROM properties WHERE id = ?", id)) ?? null;
}

// React `cache` men-dedupe pemanggilan per request: layout dan page memakai
// sesi yang sama tanpa query ulang ke database.
export const getOpsSession = cache(async (): Promise<OpsSessionUser | null> => {
  const store = await cookies();
  const claims = await verifySessionToken(store.get(SESSION_COOKIE)?.value, "ops");
  if (!claims) return null;
  return resolveOpsUser(claims);
});

interface OpsUserJoinRow {
  id: number;
  property_id: number | null;
  role: string;
  email: string | null;
  username: string | null;
  full_name: string;
  department: string | null;
  cohort: string | null;
  photo_url: string | null;
  is_anchor_hrd: number;
  must_change_pin: number;
  p_id: number;
  p_brand: string;
  p_hotel_name: string;
  p_code: string;
  p_is_active: number;
  p_created_at: string;
}

async function resolveOpsUser(claims: SessionClaims): Promise<OpsSessionUser | null> {
  if (!OPS_ROLES.includes(claims.role as Role)) return null;
  // Satu query JOIN untuk user + properti (sebelumnya dua query berurutan).
  const row = await get<OpsUserJoinRow>(
    `SELECT u.id, u.property_id, u.role, u.email, u.username, u.full_name, u.department, u.cohort,
            u.photo_url, u.is_anchor_hrd, u.must_change_pin,
            p.id AS p_id, p.brand AS p_brand, p.hotel_name AS p_hotel_name, p.code AS p_code,
            p.is_active AS p_is_active, p.created_at AS p_created_at
     FROM users u
     JOIN properties p ON p.id = u.property_id
     WHERE u.id = ? AND u.is_active = 1
       AND u.role IN ('hrd','gm','hrd_staff','supervisor','trainee','probation')`,
    claims.uid,
  );
  if (!row || !row.username || !row.property_id) return null;
  return {
    id: row.id,
    propertyId: row.property_id,
    role: row.role as OpsRole,
    email: row.email,
    username: row.username,
    fullName: row.full_name,
    department: row.department,
    cohort: row.cohort,
    photoUrl: row.photo_url,
    isAnchorHrd: row.is_anchor_hrd === 1,
    mustChangePin: row.must_change_pin === 1,
    property: {
      id: row.p_id,
      brand: row.p_brand,
      hotel_name: row.p_hotel_name,
      code: row.p_code,
      is_active: row.p_is_active,
      created_at: row.p_created_at,
    },
  };
}

export async function requireOpsPage(allowedRoles?: readonly OpsRole[]): Promise<OpsSessionUser> {
  const user = await getOpsSession();
  if (!user) redirect("/login");
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect("/dashboard?denied=1");
  }
  return user;
}

type ApiAuthResult<T> = { ok: true; user: T } | { ok: false; response: NextResponse };

function jsonError(message: string, status: number): NextResponse {
  return Response.json({ ok: false, error: message }, { status }) as NextResponse;
}

export async function requireApiOps(
  request: NextRequest,
  allowedRoles?: readonly OpsRole[],
  options?: { allowMustChangePin?: boolean },
): Promise<ApiAuthResult<OpsSessionUser>> {
  const claims = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value, "ops");
  if (!claims) {
    return { ok: false, response: jsonError("Sesi tidak valid. Silakan login kembali.", 401) };
  }
  const user = await resolveOpsUser(claims);
  if (!user) {
    return { ok: false, response: jsonError("Akun tidak aktif atau sesi berakhir.", 401) };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return { ok: false, response: jsonError("Anda tidak memiliki akses untuk aksi ini.", 403) };
  }
  if (user.mustChangePin && !options?.allowMustChangePin) {
    return { ok: false, response: jsonError("Anda harus mengganti PIN terlebih dahulu di halaman Pengaturan.", 403) };
  }
  return { ok: true, user };
}

export { jsonError };
