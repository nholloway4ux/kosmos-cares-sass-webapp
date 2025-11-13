import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";

export const runtime = "nodejs"; // ensure Node runtime (Prisma requires Node)

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-10-29.clover",
});

if (!process.env.STRIPE_WEBHOOK_SECRET) {
  console.warn(
    "STRIPE_WEBHOOK_SECRET not set — webhooks will fail signature verification"
  );
}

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

async function safeUpdateOrg(
  orgId: string,
  stripeStatus?: string | null,
  periodEnd?: Date | null
) {
  try {
    const mapped = mapStatusToDb(stripeStatus);
    await prisma.organization.update({
      where: { id: orgId },
      data: {
        subscriptionStatus: mapped,
        subscriptionEndsAt: periodEnd,
      },
    });
    console.log(`[stripe] org ${orgId} set to ${mapped} (endsAt=${periodEnd})`);
  } catch (err) {
    console.error("[stripe] prisma update failed for org", orgId, err);
  }
}

async function findOrgIdFromCustomer(
  customerId?: string | Stripe.Customer | null,
  emailFallback?: string | null
) {
  // Try to read customer email from Stripe then match with organization users
  try {
    let email: string | null = null;
    if (!customerId && emailFallback) {
      email = emailFallback;
    } else if (customerId && typeof customerId === "string") {
      const cust = await stripe.customers.retrieve(customerId);
      email = (cust as any).email ?? null;
    } else if (customerId && typeof customerId === "object") {
      email = (customerId as any).email ?? null;
    }

    if (!email) return null;

    const org = await prisma.organization.findFirst({
      where: { users: { some: { email } } },
      select: { id: true },
    });
    return org?.id ?? null;
  } catch (err) {
    console.warn("[stripe] findOrgIdFromCustomer failed", err);
    return null;
  }
}

export async function POST(req: Request) {
  const body = await req.text();
  const signature = (req.headers.get("stripe-signature") ||
    req.headers.get("Stripe-Signature") ||
    "") as string;

  // Verify signature if secret present
  let event: Stripe.Event;
  if (process.env.STRIPE_WEBHOOK_SECRET) {
    try {
      event = stripe.webhooks.constructEvent(
        body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET!
      );
    } catch (err: any) {
      console.error(
        "⚠️  Webhook signature verification failed.",
        err?.message || err
      );
      // Stripe will retry on non-2xx; return 400 to make failure explicit
      return NextResponse.json(
        { error: "Webhook signature verification failed" },
        { status: 400 }
      );
    }
  } else {
    // If secret missing (dev only), try to parse without verification
    try {
      event = JSON.parse(body);
      console.warn(
        "[stripe] STRIPE_WEBHOOK_SECRET missing — parsed event without verification (dev only)"
      );
    } catch (err) {
      console.error("[stripe] Failed to parse event body (no secret)", err);
      return NextResponse.json(
        { error: "Invalid event body" },
        { status: 400 }
      );
    }
  }

  console.log("[stripe webhook] type:", event.type);

  try {
    // --- checkout.session.completed (primary for Checkout-based subscriptions) ---
    if (event.type === "checkout.session.completed") {
      // event.data.object may be shallow — treat as any initially
      let session = event.data.object as any as Stripe.Checkout.Session;
      console.log(
        "[stripe] checkout.session.completed raw session id:",
        session.id,
        "metadata:",
        session.metadata
      );

      // If metadata or subscription info missing, retrieve the session from Stripe with expand
      if (
        !session.metadata ||
        Object.keys(session.metadata).length === 0 ||
        !session.subscription
      ) {
        try {
          const fetched = await stripe.checkout.sessions.retrieve(
            typeof session.id === "string" ? session.id : (session.id as any),
            {
              expand: ["subscription", "customer"],
            }
          );
          session = fetched as unknown as Stripe.Checkout.Session;
          console.log(
            "[stripe] fetched session (expanded) metadata:",
            (session as any).metadata,
            "subscription:",
            (session as any).subscription
          );
        } catch (err) {
          console.warn("[stripe] failed to fetch expanded session", err);
        }
      }

      const subscriptionId =
        typeof (session as any).subscription === "string"
          ? (session as any).subscription
          : (session as any).subscription?.id;
      // prefer subscription.metadata, but session.metadata can carry org info too
      const orgFromSession = (session as any).metadata?.organizationId ?? null;

      if (subscriptionId) {
        try {
          // retrieve subscription and assert it's a Subscription for TypeScript
          const sub = (await stripe.subscriptions.retrieve(
            subscriptionId
          )) as unknown as Stripe.Subscription;
          const status = sub.status;
          let periodEnd: Date | null = null;

          // current_period_end is present on Stripe.Subscription
          if ((sub as any).current_period_end)
            periodEnd = new Date((sub as any).current_period_end * 1000);
          else if ((sub as any).latest_invoice) {
            try {
              // latest_invoice can be a string id or an object - retrieve the invoice and assert its type
              const invId =
                typeof (sub as any).latest_invoice === "string"
                  ? (sub as any).latest_invoice
                  : (sub as any).latest_invoice?.id;
              const inv = (await stripe.invoices.retrieve(
                invId
              )) as unknown as Stripe.Invoice;
              if (inv && (inv as any).period_end)
                periodEnd = new Date((inv as any).period_end * 1000);
            } catch (ie) {
              console.warn("[stripe] invoice retrieve fallback failed", ie);
            }
          }

          // metadata on subscription may include organizationId
          const orgId =
            (sub.metadata && (sub.metadata.organizationId ?? null)) ||
            orgFromSession;

          if (orgId) {
            await safeUpdateOrg(orgId, sub.status, periodEnd);
          } else {
            console.warn(
              "[stripe] checkout.session.completed: no organizationId metadata and unable to map via customer"
            );
          }
        } catch (subErr) {
          console.error(
            "[stripe] failed to retrieve/process subscription",
            subscriptionId,
            subErr
          );
        }
      } else if (orgFromSession) {
        // fallback if no subscription id available — mark active for 30 days
        await safeUpdateOrg(
          orgFromSession,
          "active",
          new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        );
      } else {
        console.warn(
          "[stripe] checkout.session.completed: no subscription id and no org metadata on session"
        );
      }
    }

    // --- invoice.payment_succeeded ---
    if (event.type === "invoice.payment_succeeded") {
      // event payload may be shallow/untyped — use any to read subscription field safely
      const invoice = event.data.object as any;
      const subscriptionId =
        typeof invoice.subscription === "string"
          ? invoice.subscription
          : (invoice.subscription as any)?.id;
      console.log(
        "[stripe] invoice.payment_succeeded invoice:",
        invoice.id,
        "metadata:",
        invoice.metadata
      );
      if (subscriptionId) {
        try {
          const sub = (await stripe.subscriptions.retrieve(
            subscriptionId
          )) as unknown as Stripe.Subscription;
          console.log(
            "[stripe] invoice -> subscription:",
            (sub as any).id,
            "metadata:",
            (sub as any).metadata
          );
          let periodEnd: Date | null = null;
          if ((sub as any).current_period_end)
            periodEnd = new Date((sub as any).current_period_end * 1000);
          else if (invoice.period_end)
            periodEnd = new Date(invoice.period_end * 1000);

          let orgId =
            (sub as any).metadata?.organizationId ||
            invoice.metadata?.organizationId ||
            null;
          if (!orgId) {
            orgId = await findOrgIdFromCustomer(
              (sub as any).customer,
              invoice.customer_email ?? null
            );
            if (orgId)
              console.log(
                "[stripe] invoice.payment_succeeded -> mapped org via customer to",
                orgId
              );
          }

          if (orgId) await safeUpdateOrg(orgId, sub.status, periodEnd);
          else
            console.warn(
              "[stripe] invoice.payment_succeeded: no org metadata and could not map customer"
            );
        } catch (err) {
          console.error(
            "[stripe] failed to handle invoice.payment_succeeded for subscription",
            subscriptionId,
            err
          );
        }
      } else {
        console.warn(
          "[stripe] invoice.payment_succeeded: no subscription id on invoice"
        );
      }
    }

    // --- subscription lifecycle events ---
    if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      // event.data.object may be shallow; widen to any then to Subscription
      const subscription = event.data.object as any as Stripe.Subscription;
      console.log(
        "[stripe] subscription lifecycle event:",
        event.type,
        "id:",
        (subscription as any).id,
        "metadata:",
        (subscription as any).metadata,
        "status:",
        (subscription as any).status
      );

      // compute period end
      let periodEnd: Date | null = null;
      if ((subscription as any).current_period_end)
        periodEnd = new Date((subscription as any).current_period_end * 1000);

      let orgId = (subscription as any).metadata?.organizationId ?? null;
      if (!orgId) {
        orgId = await findOrgIdFromCustomer(
          (subscription as any).customer,
          null
        );
        if (orgId)
          console.log(
            "[stripe] subscription event -> mapped org via customer to",
            orgId
          );
      }

      if (orgId) {
        const statusToSet =
          event.type === "customer.subscription.deleted"
            ? "free"
            : (subscription as any).status;
        await safeUpdateOrg(orgId, statusToSet, periodEnd);
      } else {
        console.warn(
          "[stripe] subscription event: no organizationId metadata and unable to map via customer"
        );
      }
    }
  } catch (err) {
    console.error("Error processing webhook:", err);
    // Return 200 to prevent aggressive retries, but log heavily for debugging.
    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ received: true });
}
