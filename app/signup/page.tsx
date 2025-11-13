"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

export default function SignupPage() {
  const [companyName, setCompanyName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Basic validation
    if (!companyName || !subdomain || !email || !password) {
      return setError("All fields are required");
    }

    // Subdomain validation
    if (!/^[a-zA-Z0-9-]+$/.test(subdomain)) {
      return setError(
        "Subdomain can only contain letters, numbers, and hyphens"
      );
    }

    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyName,
        subdomain,
        email,
        password,
      }),
    });

    let data: { token?: string; error?: string } | null = null;
    try {
      data = (await res.json()) as { token?: string; error?: string };
    } catch {
      return setError("Something went wrong");
    }

    if (!res.ok) return setError(data?.error ?? "Signup failed");

    // Save token and redirect to onboarding/subscription page
    if (data?.token) localStorage.setItem("jwt", data.token);
    router.push(`/onboarding/subscription`);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create your company account</CardTitle>
          <CardDescription>
            Get started with a free account. Upgrade anytime to access all
            features.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Input
                placeholder="Company name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Input
                placeholder="Subdomain (e.g. company-name)"
                value={subdomain}
                onChange={(e) => setSubdomain(e.target.value.toLowerCase())}
              />
            </div>
            <div className="space-y-2">
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <Button type="submit" className="w-full">
              Create account
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
