import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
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

export async function getOpsSession(): Promise<OpsSessionUser | null> {
  const store = await cookies();
  const claims = await verifySessionToken(store.get(SESSION_COOKIE)?.value, "ops");
  if (!claims) return null;
  return resolveOpsUser(claims);
}

async function resolveOpsUser(claims: SessionClaims): Promise<OpsSessionUser | null> {
  if (!OPS_ROLES.includes(claims.role as Role)) return null;
  const user = await get<UserRow>(
    "SELECT * FROM users WHERE id = ? AND is_active = 1 AND role IN ('hrd','gm','duty_manager','trainee')",
    claims.uid,
  );
  if (!user || !user.username || !user.property_id) return null;
  const property = await getPropertyById(user.property_id);
  if (!property) return null;
  return {
    id: user.id,
    propertyId: user.property_id,
    role: user.role as OpsRole,
    email: user.email,
    username: user.username,
    fullName: user.full_name,
    department: user.department,
    cohort: user.cohort,
    isAnchorHrd: user.is_anchor_hrd === 1,
    mustChangePin: user.must_change_pin === 1,
    property,
  };
}

export async function requireOpsPage(allowedRoles?: OpsRole[]): Promise<OpsSessionUser> {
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
  allowedRoles?: OpsRole[],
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
