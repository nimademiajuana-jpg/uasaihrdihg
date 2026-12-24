import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";
import { verifySessionToken } from "@/lib/session";

function redirectTo(request: NextRequest, pathname: string) {
  return NextResponse.redirect(new URL(pathname, request.url));
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const ops = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value, "ops");

  if (pathname === "/login") {
    if (ops) return redirectTo(request, ops.mcp ? "/settings" : "/dashboard");
    return NextResponse.next();
  }
  if (pathname === "/") {
    if (ops) return redirectTo(request, ops.mcp ? "/settings" : "/dashboard");
    return NextResponse.next();
  }

  if (!ops) {
    const next = encodeURIComponent(`${pathname}${search}`);
    return redirectTo(request, `/login?next=${next}`);
  }
  if (ops.mcp && pathname !== "/settings") {
    return redirectTo(request, "/settings");
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
