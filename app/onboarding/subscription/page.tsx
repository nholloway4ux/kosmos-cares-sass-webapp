"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner"; // optional, remove if not installed

interface PlanType {
  id: string;
  name: string;
  price: number;
  features: string[];
  billingPeriod: "monthly" | "yearly";
}

const plans: PlanType[] = [
  {
    id: "starter",
    name: "Starter",
    price: 29,
    billingPeriod: "monthly",
    features: [
      "Up to 5 active job postings",
      "Basic job listing features",
      "Email support",
      "Basic analytics",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    price: 99,
    billingPeriod: "monthly",
    features: [
      "Up to 20 active job postings",
      "Advanced job listing features",
      "Priority support",
      "Advanced analytics",
      "Custom branding",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 299,
    billingPeriod: "monthly",
    features: [
      "Unlimited job postings",
      "Premium job listing features",
      "24/7 Priority support",
      "Full analytics suite",
      "Custom branding",
      "API access",
      "Dedicated account manager",
    ],
  },
];

/** Safely decode a JWT payload. Returns parsed payload or null. */
function decodeJwtPayload(token?: string) {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    // base64url -> base64
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    // Pad with '=' to make length a multiple of 4
    const padded = base64 + "===".slice((base64.length + 3) % 4);
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export default function SubscriptionPage() {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("jwt");
    if (!token) {
      router.push("/login");
      return;
    }

    const payload = decodeJwtPayload(token);
    if (!payload) {
      // invalid token
      localStorage.removeItem("jwt");
      router.push("/login");
      return;
    }

    // optional: check exp if present
    if (payload.exp && Date.now() >= payload.exp * 1000) {
      localStorage.removeItem("jwt");
      router.push("/login");
      return;
    }
  }, [router]);

  const handleSubscribe = async (planId: string) => {
    const token = localStorage.getItem("jwt");
    if (!token) {
      toast?.error?.("Please log in to subscribe");
      router.push("/login");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/subscription/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Failed to create subscription");
      }

      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No checkout URL received");
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "string"
            ? err
            : "Failed to create subscription. Please try again.";
      console.error("Subscription error:", err);
      toast?.error?.(message);
      if (message.includes("Unauthorized")) {
        localStorage.removeItem("jwt");
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePlanSelect = (planId: string) => setSelectedPlan(planId);

  return (
    <div className="min-h-screen bg-muted p-8">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold mb-4">
            Choose your subscription plan
          </h1>
          <p className="text-muted-foreground">
            Select the plan that best fits your needs. You can upgrade or
            downgrade at any time.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              className={`${selectedPlan === plan.id ? "border-primary" : ""} cursor-pointer transition-all hover:shadow-lg`}
              onClick={() => handlePlanSelect(plan.id)}
            >
              <CardHeader>
                <CardTitle>
                  <div className="flex justify-between items-center">
                    <span>{plan.name}</span>
                    <span className="text-2xl font-bold">
                      ${plan.price}
                      <span className="text-sm font-normal text-muted-foreground">
                        /mo
                      </span>
                    </span>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-center">
                      <svg
                        className="w-4 h-4 mr-2 text-green-500"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path d="M5 13l4 4L19 7"></path>
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full mt-6"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSubscribe(plan.id);
                  }}
                  disabled={loading}
                  variant={selectedPlan === plan.id ? "default" : "outline"}
                >
                  {loading ? "Processing..." : "Subscribe Now"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
