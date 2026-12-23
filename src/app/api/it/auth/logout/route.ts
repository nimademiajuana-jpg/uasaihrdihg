import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { clearItSessionCookie, getItSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const itUser = await getItSession();
  if (itUser) {
    await logAudit({
      propertyId: itUser.selectedPropertyId,
      actorId: itUser.id,
      action: "auth.logout",
      targetType: "user",
      targetId: itUser.id,
      metadata: { email: itUser.email, portal: "it" },
    });
  }
  await clearItSessionCookie();
  return NextResponse.redirect(new URL("/it/login", request.url), 303);
}
