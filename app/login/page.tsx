"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

declare global {
  interface Window {
    __turnstileCallback?: (token: string) => void;
  }
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY;
    if (!sitekey) {
      // In dev, allow bypass for convenience (do not use in production)
      setCaptchaToken("dev-bypass");
      return;
    }

    window.__turnstileCallback = (token: string) => setCaptchaToken(token);
    if (!document.querySelector("#cf-turnstile-script")) {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      s.async = true;
      s.id = "cf-turnstile-script";
      document.body.appendChild(s);
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!captchaToken) {
      setError("Please complete the captcha.");
      return;
    }
    setLoading(true);

    // Debug: attempt to submit
    console.log("[LOGIN-CLIENT] submitting", {
      email,
      captchaTokenPresent: !!captchaToken,
    });

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // ensure browser accepts Set-Cookie from server and sends cookies on same-origin requests
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });

    let data: { token?: string; error?: string } | null = null;
    try {
      // only attempt to parse JSON if server returned a body
      data = (await res.json()) as { token?: string; error?: string };
    } catch {
      data = null;
    }
    setLoading(false);

    // Debug: response from server
    console.log("[LOGIN-CLIENT] response status:", res.status, "body:", data);

    if (!res.ok) {
      console.log("[LOGIN-CLIENT] login failed:", data?.error);
      setError(data?.error ?? "Login failed");
      return;
    }

    console.log(
      "[LOGIN-CLIENT] received token (first 32 chars):",
      data?.token?.slice(0, 32)
    );
    // keep client-side token for API calls that use Authorization header
    if (data?.token) localStorage.setItem("jwt", data.token);
    // replace history entry so Back doesn't go back to login
    router.replace("/dashboard/home");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>HR Login</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              disabled={loading}
            />
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              disabled={loading}
            />
            <div className="text-right">
              <Link href="/forgot-password" className="text-sm hover:underline">
                Forgot password?
              </Link>
            </div>
            <div
              className="cf-turnstile"
              data-sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY}
              data-callback="__turnstileCallback"
            />
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <Button
              type="submit"
              className="w-full"
              disabled={!captchaToken || loading}
            >
              {loading ? (
                <>
                  <svg
                    className="animate-spin h-4 w-4 mr-2"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                    ></path>
                  </svg>
                  Signing in...
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
