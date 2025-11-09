import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function middleware(request: NextRequest) {
  // first attempt NextAuth's token (this is the recommended auth method)
  const token = await getToken({ req: request });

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
    // ignore cookie read errors
    hasJwtCookie = false;
  }

  // Protect all dashboard routes
  if (request.nextUrl.pathname.startsWith("/dashboard")) {
    if (!token && !hasJwtCookie) {
      // no next-auth token and no jwt cookie => redirect to login
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Skip subscription check for demo page
    if (request.nextUrl.pathname.startsWith("/dashboard/jobs/demo")) {
      return NextResponse.next();
    }

    // Check subscription status
    const authHeaderValue = token ? String(token) : jwtCookieValue;

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/subscription/status`, {
        headers: {
          Authorization: `Bearer ${authHeaderValue}`,
        },
      });

      if (response.ok) {
        const { status } = await response.json();

        // If subscription is FREE and user is not on allowed free pages
        if (status === "FREE" && !request.nextUrl.pathname.startsWith("/dashboard/free")) {
          // Allow access to home and demo pages for free users
          const allowedFreePages = ["/dashboard/home", "/dashboard/jobs", "/dashboard/jobs/demo"];
          const isAllowed = allowedFreePages.some(page => request.nextUrl.pathname.startsWith(page));
          
          if (!isAllowed) {
            return NextResponse.redirect(new URL("/onboarding/subscription", request.url));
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