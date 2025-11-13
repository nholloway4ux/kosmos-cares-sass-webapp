import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function middleware(request: NextRequest) {
  // Try to get a raw NextAuth JWT (raw: true returns the signed token string if available)
  // Fallback will be to our httpOnly "jwt" cookie set on login.
  const rawNextAuthToken = await getToken({ req: request, raw: true });

  // If not present, still attempt to read the token object (non-raw) for any future uses
  const tokenObj = await getToken({ req: request });

  // If not a NextAuth token, check for a 'jwt' cookie fallback (dev/testing)
  let hasJwtCookie = false;
  let jwtCookieValue: string | undefined;
  try {
    const cookie = request.cookies.get("jwt");
    if (cookie && cookie.value) {
      hasJwtCookie = true;
      jwtCookieValue = cookie.value;
    }
  } catch (e) {
    hasJwtCookie = false;
  }

  // Protect all dashboard routes
  if (request.nextUrl.pathname.startsWith("/dashboard")) {
    if (!rawNextAuthToken && !tokenObj && !hasJwtCookie) {
      // no next-auth token and no jwt cookie => redirect to login
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Skip subscription check for demo page
    if (request.nextUrl.pathname.startsWith("/dashboard/jobs/demo")) {
      return NextResponse.next();
    }

    // Choose auth header value:
    // Prefer raw NextAuth token string, otherwise use jwt cookie
    const authHeaderValue = rawNextAuthToken ?? jwtCookieValue ?? undefined;

    // Debug info (short, non-secret): log whether we used NextAuth or cookie and token length
    try {
      const source = rawNextAuthToken
        ? "nextauth-raw"
        : hasJwtCookie
          ? "jwt-cookie"
          : "token-object";
      const len = authHeaderValue ? String(authHeaderValue).length : 0;
      console.log(
        `[middleware] auth source=${source} tokenLength=${len} path=${request.nextUrl.pathname}`
      );
    } catch {}

    if (!authHeaderValue) {
      // If no usable token string, redirect to login
      return NextResponse.redirect(new URL("/login", request.url));
    }

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_APP_URL}/api/subscription/status`,
        {
          headers: {
            Authorization: `Bearer ${authHeaderValue}`,
          },
        }
      );

      // If subscription/status returns 401, let user be redirected to login
      if (response.status === 401) {
        return NextResponse.redirect(new URL("/login", request.url));
      }

      if (response.ok) {
        const { status } = await response.json();

        // If subscription is FREE and user is not on allowed free pages
        if (
          status === "FREE" &&
          !request.nextUrl.pathname.startsWith("/dashboard/free")
        ) {
          // Allow access to home and demo pages for free users
          const allowedFreePages = [
            "/dashboard/home",
            "/dashboard/jobs",
            "/dashboard/jobs/demo",
          ];
          const isAllowed = allowedFreePages.some((page) =>
            request.nextUrl.pathname.startsWith(page)
          );

          if (!isAllowed) {
            return NextResponse.redirect(
              new URL("/onboarding/subscription", request.url)
            );
          }
        }
      }
    } catch (error) {
      console.error("Middleware subscription check error:", error);
      // Allow through on error to avoid blocking access
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
