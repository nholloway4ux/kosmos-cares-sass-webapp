"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useState } from "react";

export default function NavBar() {
  const pathname = usePathname() || "/";
  const { data: session, status } = useSession();
  const [localAuth, setLocalAuth] = useState<{
    isAuthenticated: boolean;
    role?: string | undefined;
  }>({ isAuthenticated: false });

  const isNextAuthAuthenticated = status === "authenticated";

  // Type-guard to safely read `role` from `session.user` without using `any`.
  function hasRole(u: unknown): u is { role?: string } {
    return (
      typeof u === "object" &&
      u !== null &&
      "role" in (u as Record<string, unknown>)
    );
  }

  const sessionRole = hasRole(session?.user)
    ? (session!.user as { role?: string }).role
    : undefined;

  // Fallback to local JWT (older flows store a JWT in localStorage)
  useEffect(() => {
    try {
      const token = localStorage.getItem("jwt");
      if (!token) {
        setLocalAuth({ isAuthenticated: false });
        return;
      }
      const base64Url = token.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split("")
          .map(function (c) {
            return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
          })
          .join("")
      );
      const jwtPayload = JSON.parse(jsonPayload as string);

      // Validate expiry if present. `exp` in JWT is seconds since epoch.
      if (jwtPayload && typeof jwtPayload.exp === "number") {
        const expired = Date.now() >= jwtPayload.exp * 1000;
        if (expired) {
          try {
            localStorage.removeItem("jwt");
          } catch {}
          setLocalAuth({ isAuthenticated: false });
          return;
        }
      }

      setLocalAuth({ isAuthenticated: true, role: jwtPayload.role });
    } catch (e) {
      try {
        localStorage.removeItem("jwt");
      } catch {}
      setLocalAuth({ isAuthenticated: false });
    }
  }, []);

  const isAuthenticated = isNextAuthAuthenticated || localAuth.isAuthenticated;
  const role = sessionRole ?? localAuth.role;

  // Define which roles can see which links. Adjust as needed.
  const ROLE_MAP: Record<string, string[]> = {
    jobs: ["ADMIN", "EDITOR", "VIEWER"],
    team: ["ADMIN", "EDITOR"],
    subscription: ["ADMIN", "EDITOR"],
  };

  function canSee(feature: keyof typeof ROLE_MAP) {
    const allowed = ROLE_MAP[feature];
    if (!isAuthenticated) return false;
    if (!allowed || allowed.length === 0) return true;
    return !!role && allowed.includes(role);
  }

  function isActive(path: string) {
    return pathname === path || pathname.startsWith(path + "/");
  }

  return (
    <nav className="bg-black/95 border-b border-slate-800 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-6">
          {isAuthenticated ? (
            <>
              <Link href="/dashboard/home" className="text-lg font-semibold">
                Dashboard
              </Link>

              {canSee("jobs") && (
                <Link
                  href="/dashboard/jobs"
                  className={
                    "text-sm " +
                    (isActive("/dashboard/jobs")
                      ? "text-white/90"
                      : "text-muted-foreground")
                  }
                >
                  Jobs
                </Link>
              )}

              {canSee("team") && (
                <Link
                  href="/dashboard/team"
                  className={
                    "text-sm " +
                    (isActive("/dashboard/team")
                      ? "text-white/90"
                      : "text-muted-foreground")
                  }
                >
                  Team
                </Link>
              )}

              {canSee("subscription") && (
                <Link
                  href="/onboarding/subscription"
                  className={
                    "text-sm " +
                    (isActive("/onboarding/subscription")
                      ? "text-white/90"
                      : "text-muted-foreground")
                  }
                >
                  Subscription
                </Link>
              )}
            </>
          ) : (
            // Minimal nav for unauthenticated users
            <>
              <Link href="/" className="text-lg font-semibold">
                Home
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isAuthenticated ? (
            <>
              <Link href="/login">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-sm text-white/90"
                >
                  Login
                </Button>
              </Link>
              <Link href="/signup">
                <Button variant="default" size="sm" className="text-sm">
                  Sign up
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="text-sm text-white/80"
                onClick={() => window.history.back()}
              >
                Back
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-sm text-white/90"
                onClick={() => {
                  // remove local token if present and sign out next-auth session
                  try {
                    localStorage.removeItem("jwt");
                  } catch {}
                  signOut({ callbackUrl: "/" });
                }}
              >
                Sign out
              </Button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
