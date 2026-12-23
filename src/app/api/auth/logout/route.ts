import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { clearOpsSessionCookie, getOpsSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const user = await getOpsSession();
  if (user) {
    await logAudit({
      propertyId: user.propertyId,
      actorId: user.id,
      action: "auth.logout",
      targetType: "user",
      targetId: user.id,
      metadata: { username: user.username, role: user.role },
    });
  }
  await clearOpsSessionCookie();
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
