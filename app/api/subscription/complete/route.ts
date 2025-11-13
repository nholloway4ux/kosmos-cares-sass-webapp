import { NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/app/lib/auth";

export const runtime = "nodejs";

function mapStatusToDb(status?: string | null) {
  if (!status) return "FREE";
  const s = status.toLowerCase();
  if (s === "active" || s === "trialing") return "ACTIVE";
  if (
    s === "past_due" ||
    s === "unpaid" ||
    s === "incomplete" ||
    s === "canceled"
  )
    return "EXPIRED";
  return "FREE";
}

export async function POST(req: Request) {
  try {
    // Lazy-create Stripe client at runtime so module initialization doesn't require secrets
    const stripeSecret = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecret) {
      console.error(
        "[subscription/complete] STRIPE_SECRET_KEY missing — cannot initialize Stripe"
      );
      return NextResponse.json(
        { error: "Payment provider not configured" },
        { status: 500 }
      );
    }
    const stripe = new Stripe(stripeSecret, {
      apiVersion: "2025-10-29.clover",
    });

    const url = new URL(req.url);
    const sessionId =
      url.searchParams.get("session_id") ?? (await req.json()).session_id;
    if (!sessionId)
      return NextResponse.json(
        { error: "Missing session_id" },
        { status: 400 }
      );

    // Authenticate: accept Bearer token (same as other internal APIs)
    const auth = req.headers.get("authorization") ?? "";
    const token = auth.replace(/^Bearer\s+/i, "");
    const payload = verifyToken(token);
    if (!payload)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Retrieve the Checkout Session, expand subscription and customer so we don't need extra calls later
    const sessionRaw = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription", "customer"],
    });
    const session = sessionRaw as unknown as Stripe.Checkout.Session;

    // Prefer metadata on subscription or session
    const subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : ((session.subscription as Stripe.Subscription | undefined)?.id ??
          null);

    let orgId: string | null = session.metadata?.organizationId ?? null;

    // If we have a subscription id, retrieve subscription and inspect metadata/status/period_end
    if (subscriptionId) {
      const subRaw = await stripe.subscriptions.retrieve(subscriptionId);
      const sub = subRaw as unknown as Stripe.Subscription;

      // Try to get orgId from subscription metadata if not present
      orgId = orgId || (sub.metadata?.organizationId ?? null);

      // Fallback: map using customer email if orgId missing
      if (!orgId) {
        const custEmail =
          session.customer_details?.email ??
          (typeof session.customer === "object" && session.customer !== null
            ? (session.customer as Stripe.Customer).email
            : null);
        if (custEmail) {
          const org = await prisma.organization.findFirst({
            where: { users: { some: { email: custEmail } } },
            select: { id: true },
          });
          orgId = org?.id ?? null;
        }
      }

      // SAFELY read current_period_end at runtime (Stripe types may not expose this prop)
      const subAsRecord = sub as unknown as Record<string, unknown>;
      const periodEnd =
        typeof subAsRecord.current_period_end === "number"
          ? new Date((subAsRecord.current_period_end as number) * 1000)
          : null;

      const mapped = mapStatusToDb(sub.status);

      if (orgId) {
        await prisma.organization.update({
          where: { id: orgId },
          data: { subscriptionStatus: mapped, subscriptionEndsAt: periodEnd },
        });
        console.log(
          "[subscription/complete] updated org",
          orgId,
          mapped,
          periodEnd
        );
        return NextResponse.json({ ok: true });
      } else {
        console.warn(
          "[subscription/complete] could not map subscription to org",
          subscriptionId
        );
        return NextResponse.json(
          { error: "Could not map subscription to organization" },
          { status: 404 }
        );
      }
    }

    // No subscription id (rare): fallback to marking org active for a short trial if metadata present
    if (orgId) {
      const endsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await prisma.organization.update({
        where: { id: orgId },
        data: { subscriptionStatus: "ACTIVE", subscriptionEndsAt: endsAt },
      });
      console.log(
        "[subscription/complete] marked org active (fallback)",
        orgId
      );
      return NextResponse.json({ ok: true });
    }

    // Last resort: try to map via session.customer_details.email
    const emailFallback = session.customer_details?.email ?? null;
    if (emailFallback) {
      const org = await prisma.organization.findFirst({
        where: { users: { some: { email: emailFallback } } },
        select: { id: true },
      });
      if (org?.id) {
        await prisma.organization.update({
          where: { id: org.id },
          data: {
            subscriptionStatus: "ACTIVE",
            subscriptionEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
        console.log(
          "[subscription/complete] mapped via email fallback",
          org.id
        );
        return NextResponse.json({ ok: true });
      }
    }

    return NextResponse.json(
      { error: "Unable to update subscription" },
      { status: 400 }
    );
  } catch (err) {
    console.error("[subscription/complete] error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
