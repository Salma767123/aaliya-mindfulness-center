/**
 * Runs before admin pages and the admin API are served.
 *
 * It is a first, cheap gate: a visitor with no session cookie is sent to the
 * sign-in page before any admin screen loads. It is not the security boundary.
 * Every admin API route checks the session against the database itself
 * (src/server/admin-route.ts), and the admin screens hold no data of their own.
 */
import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIES = ["__Host-amc_admin", "amc_admin"];
/** Admin pages that must be reachable without being signed in. */
const OPEN_PAGES = new Set(["/admin/login", "/admin/setup", "/admin/forgot", "/admin/reset"]);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = SESSION_COOKIES.some((name) => request.cookies.has(name));

  if (pathname.startsWith("/admin") && !OPEN_PAGES.has(pathname) && !signedIn) {
    const login = new URL("/admin/login", request.url);
    if (pathname !== "/admin") login.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(login);
  }

  const response = NextResponse.next();
  // The admin area is never framed, cached by a shared cache, or indexed.
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/api/auth/:path*"],
};
