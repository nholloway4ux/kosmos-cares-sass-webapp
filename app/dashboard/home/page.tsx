"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Link from "next/link";
import SubscriptionCompleteClient from "./SubscriptionCompleteClient";

interface UserData {
  userId: string;
  email: string;
  role: "ADMIN" | "EDITOR" | "VIEWER";
  organizationId: string;
  organizationName?: string;
  subscriptionStatus: "FREE" | "ACTIVE" | "EXPIRED";
  subscriptionEndsAt?: string;
}

interface JobStats {
  total: number;
  published: number;
  draft: number;
}

const SUBSCRIPTION_STATUSES = ["FREE", "ACTIVE", "EXPIRED"] as const;
type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];
function isSubscriptionStatus(val: unknown): val is SubscriptionStatus {
  return (
    typeof val === "string" &&
    SUBSCRIPTION_STATUSES.includes(val as SubscriptionStatus)
  );
}

export default function DashboardHome() {
  const router = useRouter();
  const [user, setUser] = useState<UserData | null>(null);
  const [jobStats, setJobStats] = useState<JobStats>({
    total: 0,
    published: 0,
    draft: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const token = localStorage.getItem("jwt");
      if (!token) {
        router.push("/login");
        return;
      }
      // Fetch subscription status
      const subRes = await fetch("/api/subscription/status", {
        headers: { Authorization: `Bearer ${token}` },
      });

      let subscriptionStatus: SubscriptionStatus = "FREE";
      let subscriptionEndsAt: string | undefined = undefined;

      if (subRes.ok) {
        const subData = await subRes.json();
        if (isSubscriptionStatus(subData.status)) {
          subscriptionStatus = subData.status;
        }
        if (typeof subData.endsAt === "string") {
          subscriptionEndsAt = subData.endsAt;
        }
      }

      // Fetch jobs stats
      const jobsRes = await fetch("/api/public/jobs", {
        headers: { Authorization: `Bearer ${token}` },
      });

      const stats: JobStats = { total: 0, published: 0, draft: 0 };
      if (jobsRes.ok) {
        const jobsData = await jobsRes.json();
        const jobs = Array.isArray(jobsData.jobs) ? jobsData.jobs : [];
        stats.total = jobs.length;
        stats.published = jobs.filter(
          (j: { status?: string }) => j.status === "PUBLISHED"
        ).length;
        stats.draft = jobs.filter(
          (j: { status?: string }) => j.status === "DRAFT"
        ).length;
      }

      // Fetch user info (assuming from JWT)
      let payload: UserData | null = null;
      try {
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
        const jwtPayload = JSON.parse(jsonPayload);
        payload = {
          userId: jwtPayload.userId,
          email: jwtPayload.email,
          role: jwtPayload.role,
          organizationId: jwtPayload.organizationId,
          organizationName: jwtPayload.organizationName,
          subscriptionStatus,
          subscriptionEndsAt,
        };
      } catch {
        setError("Invalid user token");
        setLoading(false);
        return;
      }

      setUser(payload);

      setJobStats(stats);
      setLoading(false);
    } catch (err) {
      console.error("Dashboard load error:", err);
      setError("Failed to load dashboard");
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    // read session_id from the browser URL directly to avoid CSR bailout from useSearchParams
    const search = typeof window !== "undefined" ? window.location.search : "";
    const params = new URLSearchParams(search);
    const sessionId = params.get("session_id");
    if (!sessionId) return;

    // read token from localStorage (signup/login sets it there)
    const token = localStorage.getItem("jwt");
    if (!token) {
      // no token — redirect to login
      router.push("/login");
      return;
    }

    (async () => {
      try {
        const res = await fetch(
          `/api/subscription/complete?session_id=${encodeURIComponent(sessionId)}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (res.ok) {
          // refresh dashboard data so subscription status updates immediately
          await loadDashboard();
        } else {
          console.warn(
            "[dashboard] subscription/complete returned non-ok",
            await res.text()
          );
        }

        // remove session_id from URL to clean up
        router.replace("/dashboard/home");
      } catch (err) {
        console.error("subscription complete call failed", err);
      }
    })();
    // note: intentionally do not include window/location in deps; include router and loadDashboard only
  }, [router, loadDashboard]);

  function getRoleBadgeVariant(role: string) {
    if (role === "ADMIN") return "default";
    if (role === "EDITOR") return "secondary";
    return "outline";
  }

  function getSubscriptionBadgeVariant(status: string) {
    if (status === "ACTIVE") return "success";
    if (status === "EXPIRED") return "destructive";
    return "warning";
  }

  function handleLogout() {
    localStorage.removeItem("jwt");
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                ></path>
              </svg>
              <span>Loading dashboard...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted p-4">
        <Alert variant="destructive" className="max-w-md">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            {error || "Failed to load user data"}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const isFreeUser = user.subscriptionStatus === "FREE";
  const isExpired = user.subscriptionStatus === "EXPIRED";
  const canCreateJobs = user.role === "ADMIN" || user.role === "EDITOR";

  return (
    <div className="min-h-screen bg-muted">
      {/* Header */}
      <div className="border-b bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Dashboard</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Welcome back, {user.email}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={getRoleBadgeVariant(user.role)}>
                {user.role}
              </Badge>
              <Badge
                variant={getSubscriptionBadgeVariant(user.subscriptionStatus)}
              >
                {user.subscriptionStatus}
              </Badge>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Subscription Warnings */}
        {isExpired && (
          <Alert variant="destructive" className="mb-6">
            <AlertTitle>Subscription Expired</AlertTitle>
            <AlertDescription>
              Your subscription has expired. Please renew to continue publishing
              jobs.
              <Link
                href="/onboarding/subscription"
                className="ml-2 underline font-medium"
              >
                Renew Now
              </Link>
            </AlertDescription>
          </Alert>
        )}

        {isFreeUser && (
          <Alert variant="warning" className="mb-6">
            <AlertTitle>Free Plan</AlertTitle>
            <AlertDescription>
              You&apos;re on the free plan. Upgrade to publish jobs and unlock
              all features.
              <Link
                href="/onboarding/subscription"
                className="ml-2 underline font-medium"
              >
                Upgrade Now
              </Link>
            </AlertDescription>
          </Alert>
        )}

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardDescription>Total Jobs</CardDescription>
              <CardTitle className="text-4xl">{jobStats.total}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                All jobs in your organization
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardDescription>Published</CardDescription>
              <CardTitle className="text-4xl text-green-600">
                {jobStats.published}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Live on job board</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardDescription>Drafts</CardDescription>
              <CardTitle className="text-4xl text-yellow-600">
                {jobStats.draft}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Pending review or edits
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Manage Jobs Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
                Manage Jobs
              </CardTitle>
              <CardDescription>View and edit your job postings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link href="/dashboard/jobs">
                <Button className="w-full" variant="default">
                  View All Jobs
                </Button>
              </Link>
              {canCreateJobs ? (
                <Link
                  href={
                    isFreeUser || isExpired
                      ? "/dashboard/jobs/demo"
                      : "/dashboard/jobs/new"
                  }
                >
                  <Button className="w-full" variant="secondary">
                    {isFreeUser || isExpired
                      ? "Create Demo Job (Free)"
                      : "Create New Job"}
                  </Button>
                </Link>
              ) : (
                <Button className="w-full" variant="secondary" disabled>
                  Create Job (Admin/Editor only)
                </Button>
              )}
            </CardContent>
          </Card>

          {/* View Public Listing */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
                Public Job Board
              </CardTitle>
              <CardDescription>
                Preview your public-facing job listings
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/jobs/demo-listing">
                <Button className="w-full" variant="outline">
                  View Demo Listing
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Subscription Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                  />
                </svg>
                Subscription
              </CardTitle>
              <CardDescription>
                Manage your billing and subscription
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {user.role === "ADMIN" ? (
                <>
                  <div className="text-sm space-y-1 mb-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Status:</span>
                      <span className="font-medium">
                        {user.subscriptionStatus}
                      </span>
                    </div>
                    {user.subscriptionEndsAt && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Ends:</span>
                        <span className="font-medium text-sm">
                          {new Date(
                            user.subscriptionEndsAt
                          ).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                  </div>
                  <Link href="/onboarding/subscription">
                    <Button
                      className="w-full"
                      variant={isFreeUser ? "default" : "outline"}
                    >
                      {isFreeUser ? "Upgrade Plan" : "Manage Subscription"}
                    </Button>
                  </Link>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Contact your organization admin to manage subscription.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Role-specific features */}
          {user.role === "ADMIN" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  Admin Settings
                </CardTitle>
                <CardDescription>Organization configuration</CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full" variant="outline" disabled>
                  Settings (Coming Soon)
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Applications Card */}
          {user.role === "ADMIN" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                  Team
                </CardTitle>
                <CardDescription>View/Manage team members</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href="/dashboard/team">
                  <Button className="w-full" variant="default">
                    View Team
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}
          {/* Help & Support */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                Help & Support
              </CardTitle>
              <CardDescription>Get help and documentation</CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full" variant="outline" disabled>
                Documentation (Coming Soon)
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Role Permissions Info */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Your Permissions</CardTitle>
            <CardDescription>
              What you can do with your {user.role.toLowerCase()} role
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              {user.role === "ADMIN" && (
                <>
                  <div className="flex items-start gap-2">
                    <svg
                      className="h-5 w-5 text-green-600 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span>
                      Full access to create, edit, publish, and delete jobs
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg
                      className="h-5 w-5 text-green-600 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span>Manage organization subscription and billing</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg
                      className="h-5 w-5 text-green-600 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span>Add or remove team members</span>
                  </div>
                </>
              )}
              {user.role === "EDITOR" && (
                <>
                  <div className="flex items-start gap-2">
                    <svg
                      className="h-5 w-5 text-green-600 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span>Create and edit job postings (saved as drafts)</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg
                      className="h-5 w-5 text-yellow-600 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                    <span>Cannot publish jobs (requires admin approval)</span>
                  </div>
                </>
              )}
              {user.role === "VIEWER" && (
                <>
                  <div className="flex items-start gap-2">
                    <svg
                      className="h-5 w-5 text-green-600 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span>View job postings and applications</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg
                      className="h-5 w-5 text-yellow-600 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                    <span>Cannot create or edit jobs</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg
                      className="h-5 w-5 text-yellow-600 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                    <span>Read-only access to dashboard data</span>
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      <SubscriptionCompleteClient />
    </div>
  );
}
