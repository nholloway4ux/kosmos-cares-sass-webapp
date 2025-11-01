"use client";
import { signIn } from "next-auth/react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY;
    if (!siteKey) {
      console.warn("NEXT_PUBLIC_TURNSTILE_SITEKEY is not sset");
      return;
    }

    // expose callback for Turnstile to call
    (window as any).__turnstileCallback = (token: string) => {
      setCaptchaToken(token);
    };

    if (!document.querySelector("#cf-turnstile-script")) {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      s.async = true;
      s.id = "cf-turnstile-script";
      document.body.appendChild(s);
    } else {
      // if script already loaded, try to render (Turnstile auto-renders existing elements)
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!captchaToken) {
      alert("Please complete the captcha.");
      return;
    }

    const res = await signIn("credentials", {
      email,
      password,
      captchaToken,
      redirect: false,
    });

    if (res?.error) {
      alert("Invalid login");
    } else {
      // successful - redirect to dashboard/home
      router.push("/dashboard/home");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>HR Login</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {/* forgot password link */}
            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-sm text-muted-foreground hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            {/* Turnstile widget */}
            <div
              className="cf-turnstile"
              data-sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY}
              data-callback="__turnstileCallback"
            />

            <Button type="submit" className="w-full" disabled={!captchaToken}>
              Sign in
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
