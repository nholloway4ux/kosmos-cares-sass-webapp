import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/app/lib/auth";
import Stripe from "stripe";

const PLAN_PRICES: Record<string, string> = {
  starter: "price_1SRINS8D49oDQ7sRWCdfxwKl",
  professional: "price_1SRIO98D49oDQ7sRuoJ9Q3Ql",
  enterprise: "price_1SRIOY8D49oDQ7sRb6QsBjYr",
};

export async function POST(req: Request) {
  try {
    // Ensure Stripe secret is available at runtime before creating client
    const stripeSecret = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecret) {
      console.error("[subscription/create] STRIPE_SECRET_KEY missing");
      return NextResponse.json(
        { error: "Payment provider not configured" },
        { status: 500 }
      );
    }

    // Create Stripe client inside the request handler (lazy) so module init won't throw
    const stripe = new Stripe(stripeSecret, {
      apiVersion: "2025-10-29.clover",
    });

    const auth = req.headers.get("authorization") ?? "";
    const token = auth.replace(/^Bearer\s+/i, "");
    const payload = verifyToken(token);

    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const planId = body?.planId as string | undefined;
    const seatCount = Math.max(1, Math.floor(Number(body?.seatCount ?? 1)));

    if (Number.isNaN(seatCount) || seatCount < 1 || seatCount > 1000) {
      return NextResponse.json(
        { error: "Invalid seatCount (1..1000)" },
        { status: 400 }
      );
    }

    if (!planId || !PLAN_PRICES[planId]) {
      return NextResponse.json(
        { error: "Invalid subscription plan selected" },
        { status: 400 }
      );
    }

    const organization = await prisma.organization.findUnique({
      where: { id: payload.organizationId },
      include: {
        users: {
          where: { id: payload.userId },
        },
      },
    });

    if (!organization || !organization.users.length) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 }
      );
    }

    const user = organization.users[0];

    console.log(
      "[subscription/create] Creating checkout for org:",
      organization.id,
      "plan:",
      planId,
      "seats:",
      seatCount
    );

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: PLAN_PRICES[planId],
          quantity: seatCount,
        },
      ],
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/home?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/onboarding/subscription`,
      customer_email: user.email,
      metadata: {
        organizationId: organization.id,
        planId,
        seats: String(seatCount),
      },
      subscription_data: {
        metadata: {
          organizationId: organization.id,
          planId,
          seats: String(seatCount),
        },
      },
    });

    console.log(
      "[subscription/create] Checkout session created:",
      checkoutSession.id
    );
    return NextResponse.json({ url: checkoutSession.url });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : String(error ?? "Unknown error");
    console.error("Subscription creation error:", error);
    return NextResponse.json(
      {
        error: message || "Failed to create subscription. Please try again.",
      },
      { status: 500 }
    );
  }
}
