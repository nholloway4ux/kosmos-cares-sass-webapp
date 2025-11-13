"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function SubscriptionCompleteClient() {
  const router = useRouter();
  const search = useSearchParams();

  useEffect(() => {
    const sessionId = search.get("session_id");
    if (!sessionId) return;

    const token = localStorage.getItem("jwt");
    if (!token) {
      router.push("/login");
      return;
    }

    (async () => {
      try {
        await fetch(
          `/api/subscription/complete?session_id=${encodeURIComponent(sessionId)}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );
      } catch (err) {
        console.error("subscription complete call failed", err);
      } finally {
        // clean URL and ensure user remains on dashboard
        router.replace("/dashboard/home");
      }
    })();
  }, [router, search]);

  return null;
}
