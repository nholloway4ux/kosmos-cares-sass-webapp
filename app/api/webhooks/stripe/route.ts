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

  // helper maps stripe status -> DB enum
  function mapStatusToDb(status?: string | null) {
    if (!status) return "FREE";
    const s = status.toLowerCase();
    if (s === "active" || s === "trialing") return "ACTIVE";
    if (s === "past_due" || s === "unpaid" || s === "incomplete") return "EXPIRED";
    return "FREE";
  }

  async function safeUpdateOrg(orgId: string, stripeStatus?: string | null, periodEnd?: Date | null) {
    try {
      const mapped = mapStatusToDb(stripeStatus);
      await prisma.organization.update({
        where: { id: orgId },
        data: {
          subscriptionStatus: mapped,
          subscriptionEndsAt: periodEnd,
        },
      });
      console.log(`[stripe] org ${orgId} set to ${mapped} endsAt=${periodEnd}`);
    } catch (err) {
      console.error("[stripe] prisma update failed for org", orgId, err);
    }
  }

  try {
    // checkout.session.completed
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      console.log("[stripe] checkout.session.completed", session.id, "metadata:", session.metadata);

      const subscriptionId = typeof session.subscription === "string" ? session.subscription : (session.subscription as any)?.id;
      const orgFromSession = session.metadata?.organizationId;

      if (subscriptionId) {
        try {
          const sub = await stripe.subscriptions.retrieve(subscriptionId);
          const status = sub.status;
          let periodEnd: Date | null = null;
          if (sub.current_period_end) periodEnd = new Date(sub.current_period_end * 1000);
          else if (sub.latest_invoice) {
            try {
              const inv = await stripe.invoices.retrieve(typeof sub.latest_invoice === "string" ? sub.latest_invoice : (sub.latest_invoice as any).id);
              if (inv && inv.period_end) periodEnd = new Date(inv.period_end * 1000);
            } catch (ie) {
              console.warn("[stripe] invoice retrieve fallback failed", ie);
            }
          }
          const orgId = sub.metadata?.organizationId || orgFromSession;
          if (orgId) await safeUpdateOrg(orgId, status, periodEnd);
          else console.warn("[stripe] checkout.session.completed: no organizationId metadata found");
        } catch (subErr) {
          console.error("[stripe] failed to retrieve subscription", subscriptionId, subErr);
        }
      } else if (orgFromSession) {
        // fallback: mark active for 30 days
        await safeUpdateOrg(orgFromSession, "active", new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
      } else {
        console.warn("[stripe] no subscription id and no org metadata on session");
      }
    }

    // invoice.payment_succeeded
    if (event.type === "invoice.payment_succeeded") {
      const invoice = event.data.object as Stripe.Invoice;
      console.log("[stripe] invoice.payment_succeeded:", invoice.id);
      const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : (invoice.subscription as any)?.id;
      if (subscriptionId) {
        try {
          const sub = await stripe.subscriptions.retrieve(subscriptionId);
          const status = sub.status;
          let periodEnd: Date | null = null;
          if (sub.current_period_end) periodEnd = new Date(sub.current_period_end * 1000);
          else if (invoice.period_end) periodEnd = new Date(invoice.period_end * 1000);
          const orgId = sub.metadata?.organizationId || invoice.metadata?.organizationId;
          if (orgId) await safeUpdateOrg(orgId, status, periodEnd);
          else console.warn("[stripe] invoice.payment_succeeded: no org metadata");
        } catch (err) {
          console.error("[stripe] failed to handle invoice.payment_succeeded for subscription", subscriptionId, err);
        }
      }
    }

    // subscription created/updated
    if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated") {
      const subscription = event.data.object as Stripe.Subscription;
      const orgId = subscription.metadata?.organizationId;
      const status = subscription.status;
      let periodEnd: Date | null = null;
      if (subscription.current_period_end) periodEnd = new Date(subscription.current_period_end * 1000);
      if (orgId) {
        await safeUpdateOrg(orgId, status, periodEnd);
      } else {
        console.warn("[stripe] subscription event with no organizationId metadata");
      }
    }

    // subscription deleted
    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;
      const orgId = subscription.metadata?.organizationId;
      if (orgId) await safeUpdateOrg(orgId, "free", null);
    }
  } catch (err) {
    console.error("Error processing webhook:", err);
    // return success so Stripe doesn't keep retrying excessively (but you can return non-2xx if desired)
    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ received: true });
}