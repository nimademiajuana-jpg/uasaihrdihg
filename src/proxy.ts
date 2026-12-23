import { NextResponse, type NextRequest } from "next/server";
import { IT_SESSION_COOKIE, SESSION_COOKIE } from "@/lib/constants";
import { verifySessionToken } from "@/lib/session";

function redirectTo(request: NextRequest, pathname: string) {
  return NextResponse.redirect(new URL(pathname, request.url));
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const [ops, it] = await Promise.all([
    verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value, "ops"),
    verifySessionToken(request.cookies.get(IT_SESSION_COOKIE)?.value, "it"),
  ]);

  // Portal IT terisolasi: hanya token IT yang boleh mengakses /it/* (kecuali login).
  if (pathname === "/it/login") {
    if (it) return redirectTo(request, "/it/hotels");
    return NextResponse.next();
  }
  if (pathname.startsWith("/it")) {
    if (it) return NextResponse.next();
    if (ops) return redirectTo(request, "/dashboard");
    return redirectTo(request, "/it/login");
  }

  // Portal operasional.
  if (pathname === "/login") {
    if (ops) return redirectTo(request, ops.mcp ? "/settings" : "/dashboard");
    if (it) return redirectTo(request, "/it/hotels");
    return NextResponse.next();
  }
  if (pathname === "/") {
    if (ops) return redirectTo(request, ops.mcp ? "/settings" : "/dashboard");
    if (it) return redirectTo(request, "/it/hotels");
    return NextResponse.next();
  }

  if (!ops) {
    if (it) return redirectTo(request, "/it/hotels");
    const next = encodeURIComponent(`${pathname}${search}`);
    return redirectTo(request, `/login?next=${next}`);
  }
  if (ops.role === "it") {
    return redirectTo(request, "/it/hotels");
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
