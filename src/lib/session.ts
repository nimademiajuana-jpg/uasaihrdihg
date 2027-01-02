import { SignJWT, jwtVerify } from "jose";

export type SessionKind = "ops";

export interface SessionClaims {
  kind: SessionKind;
  uid: number;
  role: string;
  pid: number | null;
  name: string;
  department?: string | null;
  mcp?: boolean;
}

const DEV_SECRET = "ihg-learning-journey-dev-secret-change-in-production-2026";

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET || DEV_SECRET;
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  claims: SessionClaims,
  ttlSeconds = 60 * 60 * 12,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("ihg-learning-journey")
    .setAudience("ihg-learning-journey-web")
    .setSubject(String(claims.uid))
    .setIssuedAt(now)
    .setExpirationTime(now + ttlSeconds)
    .sign(getSecret());
}

export async function verifySessionToken(
  token: string | undefined | null,
  expectedKind: SessionKind,
): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      issuer: "ihg-learning-journey",
      audience: "ihg-learning-journey-web",
    });
    if (payload.kind !== expectedKind) return null;
    if (typeof payload.uid !== "number" || typeof payload.role !== "string") return null;
    return {
      kind: expectedKind,
      uid: payload.uid,
      role: payload.role,
      pid: typeof payload.pid === "number" ? payload.pid : null,
      name: typeof payload.name === "string" ? payload.name : "",
      department: typeof payload.department === "string" ? payload.department : null,
      mcp: payload.mcp === true,
    };
  } catch {
    return null;
  }
}
