import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken } from "@/lib/auth/session-token";

export function proxy(request: NextRequest): NextResponse {
  const pathname = request.nextUrl.pathname;
  const token = request.cookies.get("yorai_session")?.value;
  const isAuthenticated = token ? Boolean(verifySessionToken(token)) : false;

  // Protected routes
  if (pathname.startsWith("/dashboard") && !isAuthenticated) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Prevent authenticated users from visiting login/signup
  if (
    isAuthenticated &&
    (pathname.startsWith("/login") || pathname.startsWith("/signup"))
  ) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
