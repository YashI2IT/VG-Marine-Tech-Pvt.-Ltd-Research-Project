import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function isCookieSharedWithApi(requestHost: string): boolean {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  try {
    const apiHost = new URL(apiUrl).hostname;
    const reqHostname = requestHost.split(":")[0].toLowerCase();
    const isLocalhostPair =
      (reqHostname === "localhost" || reqHostname === "127.0.0.1") &&
      (apiHost === "localhost" || apiHost === "127.0.0.1");
    return isLocalhostPair || reqHostname === apiHost.toLowerCase();
  } catch {
    return true;
  }
}

/**
 * Server-side Next.js 16 route proxy guard for protected workspace & admin paths.
 * Prevents unauthenticated requests from hydrating private shells or triggering spurious client 401 console errors.
 * Note: Cryptographic JWT & DB tokenVersion validation remains enforced authoritatively by the Express backend.
 */
export function proxy(request: NextRequest) {
  const hostHeader = request.headers.get("host") || "localhost:3000";
  if (!isCookieSharedWithApi(hostHeader)) {
    return NextResponse.next();
  }

  const token = request.cookies.get("token")?.value;
  const hasWellFormedJwt = typeof token === "string" && token.split(".").length === 3 && token.length >= 32;

  if (!hasWellFormedJwt) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/virtual-sensor/:path*",
    "/fleet/:path*",
    "/vehicles/:path*",
    "/thermal-intelligence/:path*",
    "/thermal-events/:path*",
    "/sensor-analysis/:path*",
    "/maintenance/:path*",
    "/reports/:path*",
    "/checkout/:path*",
    "/settings/:path*",
    "/profile/:path*",
    "/onboarding/:path*",
    "/admin/:path*",
  ],
};
