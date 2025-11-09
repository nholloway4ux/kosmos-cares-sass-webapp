import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";

export const runtime = "nodejs"; // ensure Node runtime (Prisma requires Node)

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-10-29.clover",
});

export async function POST(req: Request) {
  const body = await req.text();
  const signature = (req.headers.get("stripe-signature") || req.headers.get("Stripe-Signature") || "") as string;

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    console.error("⚠️  Webhook signature verification failed.", err?.message || err);
    return NextResponse.json({ error: "Webhook signature verification failed" }, { status: 400 });
  }

  console.log("[stripe webhook] event.type:", event.type);

  try {
    // Helper to update org safely
    async function updateOrg(orgId: string, status: string | null, periodEnd: Date | null) {
      try {
        // map Stripe status to DB enum
        const mapped =
          status === "active" ? "ACTIVE" : status === "past_due" ? "EXPIRED" : "FREE";
        await prisma.organization.update({
          where: { id: orgId },
          data: {
            subscriptionStatus: mapped,
            subscriptionEndsAt: periodEnd,
          },
        });
        console.log("[stripe] updated org:", orgId, mapped, periodEnd);
      } catch (dbErr) {
        console.error("[stripe] prisma update failed for org", orgId, dbErr);
      }
    }

    // checkout.session.completed
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      console.log("[stripe] checkout.session.completed id:", session.id, "metadata:", session.metadata);

      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : (session.subscription as any)?.id;

      const orgFromSession = session.metadata?.organizationId;

      if (subscriptionId) {
        // retrieve subscription; if current_period_end missing, get latest invoice
        try {
          const sub = await stripe.subscriptions.retrieve(subscriptionId);
          const status = (sub.status || "").toLowerCase();
          let periodEndDate: Date | null = null;
          if (sub.current_period_end) {
            periodEndDate = new Date(sub.current_period_end * 1000);
          } else if (sub.latest_invoice) {
            try {
              const inv = await stripe.invoices.retrieve(typeof sub.latest_invoice === "string" ? sub.latest_invoice : (sub.latest_invoice as any).id);
              if (inv && inv.period_end) periodEndDate = new Date(inv.period_end * 1000);
            } catch (ie) {
              console.warn("[stripe] failed to fetch invoice for period_end fallback", ie);
            }
          }

          const orgId = sub.metadata?.organizationId || orgFromSession;
          if (orgId) {
            await updateOrg(orgId, status, periodEndDate);
          } else {
            console.warn("[stripe] checkout.session.completed: no organizationId metadata on subscription/session");
          }
        } catch (subErr) {
          console.error("[stripe] failed to retrieve subscription", subscriptionId, subErr);
        }
      } else if (orgFromSession) {
        // fallback: mark active for 30 days when subscription id not available
        await updateOrg(orgFromSession, "active", new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
      } else {
        console.warn("[stripe] checkout.session.completed: no subscription id and no org metadata");
      }
    }

    // invoice.payment_succeeded
    if (event.type === "invoice.payment_succeeded") {
      const invoice = event.data.object as Stripe.Invoice;
      console.log("[stripe] invoice.payment_succeeded id:", invoice.id);

      const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : (invoice.subscription as any)?.id;
      if (subscriptionId) {
        try {
          const sub = await stripe.subscriptions.retrieve(subscriptionId);
          const status = (sub.status || "").toLowerCase();
          let periodEndDate: Date | null = null;
          if (sub.current_period_end) periodEndDate = new Date(sub.current_period_end * 1000);
          else if (invoice.period_end) periodEndDate = new Date(invoice.period_end * 1000);

          const orgId = sub.metadata?.organizationId || invoice.metadata?.organizationId;
          if (orgId) {
            await updateOrg(orgId, status, periodEndDate);
          } else {
            console.warn("[stripe] invoice.payment_succeeded: no organizationId metadata found");
          }
        } catch (subErr) {
          console.error("[stripe] failed to retrieve subscription for invoice", subscriptionId, subErr);
        }
      }
    }

    // subscription created/updated
    if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated") {
      const subscription = event.data.object as Stripe.Subscription;
      const orgId = subscription.metadata?.organizationId;
      const status = (subscription.status || "").toLowerCase();
      let periodEndDate: Date | null = null;
      if (subscription.current_period_end) periodEndDate = new Date(subscription.current_period_end * 1000);
      if (orgId) {
        await updateOrg(orgId, status, periodEndDate);
      } else {
        console.warn("[stripe] subscription event with no organizationId metadata");
      }
    }

    // subscription.deleted
    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;
      const orgId = subscription.metadata?.organizationId;
      if (orgId) {
        await updateOrg(orgId, "free", null);
      }
    }
  } catch (err) {
    console.error("Error handling webhook event:", err);
    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ received: true });
}