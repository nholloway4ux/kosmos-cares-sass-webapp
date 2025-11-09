import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/app/lib/auth";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-10-29.clover",
});

/**
 * NOTE: These values must be Stripe Price IDs (price objects), not Product IDs.
 * If you only have product IDs (prod_...), create price_ objects in Stripe for per-seat pricing.
 */
const PLAN_PRICES: Record<string, string> = {
  starter: "price_1SRINS8D49oDQ7sRWCdfxwKl", // <-- replace with price ID if these are product ids
  professional: "price_1SRIO98D49oDQ7sRuoJ9Q3Ql",
  enterprise: "price_1SRIOY8D49oDQ7sRb6QsBjYr",
};

export async function POST(req: Request) {
  try {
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
      return NextResponse.json({ error: "Invalid seatCount (1..1000)" }, { status: 400 });
    }

    if (!planId || !PLAN_PRICES[planId]) {
      return NextResponse.json({ error: "Invalid subscription plan selected" }, { status: 400 });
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
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const user = organization.users[0];

    // Create Stripe checkout session with subscription_data.metadata so metadata is attached to the subscription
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
      // Attach metadata on both session and subscription_data to ensure mapping in webhooks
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

    return NextResponse.json({ url: checkoutSession.url });
  } catch (error: any) {
    console.error("Subscription creation error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create subscription. Please try again." },
      { status: 500 }
    );
  }
}