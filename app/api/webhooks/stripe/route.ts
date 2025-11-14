import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";

export const runtime = "nodejs"; // ensure Node runtime (Prisma requires Node)

// NOTE: don't construct Stripe at module scope — that can throw during Next's build-time
// evaluation when environment variables are not present. Create a lazy getter instead.
let stripeClient: Stripe | null = null;
function getStripe(): Stripe {
  if (stripeClient) return stripeClient;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY missing");
  stripeClient = new Stripe(key, { apiVersion: "2025-10-29.clover" });
  return stripeClient;
}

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

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/**
 * Extract customer value from a runtime Stripe object. Stripe places the customer
 * either as a string id or an expanded object. We return either the string id or
 * the runtime record for the expanded object; we don't pretend it is a typed
 * `Stripe.Customer` because that would require all fields to be present.
 */
function extractCustomer(
  obj: unknown
): string | Record<string, unknown> | undefined {
  if (!isObject(obj)) return undefined;
  const c = (obj as Record<string, unknown>).customer;
  if (typeof c === "string") return c;
  if (isObject(c)) return c;
  return undefined;
}

async function findOrgIdFromCustomer(
  customerId?: string | Record<string, unknown> | null,
  emailFallback?: string | null
) {
  // Try to read customer email from Stripe then match with organization users
  try {
    // Ensure we have a Stripe client at runtime
    let stripe: Stripe;
    try {
      stripe = getStripe();
    } catch (err) {
      console.warn(
        "[stripe] findOrgIdFromCustomer: STRIPE_SECRET_KEY missing",
        err
      );
      return null;
    }

    let email: string | null = null;
    if (!customerId && emailFallback) {
      email = emailFallback;
    } else if (customerId && typeof customerId === "string") {
      const cust = (await stripe.customers.retrieve(customerId)) as unknown;
      if (isObject(cust)) {
        const maybeEmail = (cust as Record<string, unknown>).email;
        if (typeof maybeEmail === "string") {
          email = maybeEmail;
        } else {
          email = null;
        }
      } else {
        email = null;
      }
    } else if (customerId && typeof customerId === "object") {
      // customerId is an expanded customer object (runtime record)
      const custObj = customerId as Record<string, unknown>;
      if (typeof custObj.email === "string") {
        email = custObj.email as string;
      } else {
        email = null;
      }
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
  // Build-time safe: create Stripe client lazily and return 500 if missing
  let stripe: Stripe;
  try {
    stripe = getStripe();
  } catch (err) {
    console.error(
      "[stripe webhook] STRIPE_SECRET_KEY missing — cannot handle webhook",
      err
    );
    return NextResponse.json(
      { error: "Payment provider not configured" },
      { status: 500 }
    );
  }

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
    } catch (err: unknown) {
      console.error(
        "⚠️  Webhook signature verification failed.",
        (err as Error)?.message || err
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
      const sessionObj = event.data.object as unknown;
      // Treat as Checkout.Session where possible
      let session = sessionObj as unknown as Stripe.Checkout.Session;

      console.log(
        "[stripe] checkout.session.completed raw session id:",
        isObject(sessionObj) &&
          typeof (sessionObj as Record<string, unknown>).id === "string"
          ? (sessionObj as Record<string, unknown>).id
          : undefined,
        "metadata:",
        session?.metadata ?? null
      );

      // If metadata or subscription info missing, retrieve the session from Stripe with expand
      const hasMetadata =
        session.metadata && Object.keys(session.metadata).length > 0;
      if (!hasMetadata || !session.subscription) {
        try {
          const fetched = await stripe.checkout.sessions.retrieve(
            typeof session.id === "string" ? session.id : undefined!,
            {
              expand: ["subscription", "customer"],
            }
          );
          session = fetched as unknown as Stripe.Checkout.Session;
          console.log(
            "[stripe] fetched session (expanded) metadata:",
            session.metadata,
            "subscription:",
            session.subscription
          );
        } catch (err) {
          console.warn("[stripe] failed to fetch expanded session", err);
        }
      }

      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : (session.subscription?.id ?? null);

      // prefer subscription.metadata, but session.metadata can carry org info too
      let orgFromSession: string | null = null;
      if (isObject(session.metadata)) {
        const m = session.metadata as Record<string, unknown>;
        if (typeof m.organizationId === "string") {
          orgFromSession = m.organizationId as string;
        }
      }

      if (subscriptionId) {
        try {
          // retrieve subscription and assert it's a Subscription for TypeScript
          const sub = (await stripe.subscriptions.retrieve(
            subscriptionId
          )) as unknown as Stripe.Subscription;

          // SAFELY read current_period_end from the runtime object
          const subAsRecord = sub as unknown as Record<string, unknown>;
          let periodEnd: Date | null = null;

          if (typeof subAsRecord.current_period_end === "number") {
            periodEnd = new Date(
              (subAsRecord.current_period_end as number) * 1000
            );
          } else if (
            typeof sub.latest_invoice !== "undefined" &&
            sub.latest_invoice
          ) {
            try {
              const invId =
                typeof sub.latest_invoice === "string"
                  ? sub.latest_invoice
                  : isObject(sub.latest_invoice) &&
                      typeof (sub.latest_invoice as Record<string, unknown>)
                        .id === "string"
                    ? ((sub.latest_invoice as Record<string, unknown>)
                        .id as string)
                    : undefined;
              if (typeof invId === "string") {
                const inv = (await stripe.invoices.retrieve(
                  invId as string
                )) as unknown as Stripe.Invoice;
                if (typeof inv.period_end === "number")
                  periodEnd = new Date(inv.period_end * 1000);
              }
            } catch (ie) {
              console.warn("[stripe] invoice retrieve fallback failed", ie);
            }
          }

          // metadata on subscription may include organizationId (read safely)
          let orgId: string | null = null;
          if (isObject(sub.metadata)) {
            const sm = sub.metadata as Record<string, unknown>;
            if (typeof sm.organizationId === "string")
              orgId = sm.organizationId as string;
          }
          orgId = orgId || orgFromSession;

          // read status safely
          let subStatus: string | null = null;
          if (
            isObject(sub) &&
            typeof (sub as Record<string, unknown>).status === "string"
          ) {
            subStatus = (sub as Record<string, unknown>).status as string;
          }

          if (orgId) {
            // call safeUpdateOrg with validated values
            await safeUpdateOrg(orgId, subStatus, periodEnd);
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
      const invoiceObj = event.data.object as unknown;
      // read subscription field (string or object)
      const invoiceSubscriptionId =
        isObject(invoiceObj) &&
        typeof (invoiceObj as Record<string, unknown>).subscription === "string"
          ? ((invoiceObj as Record<string, unknown>).subscription as string)
          : isObject(invoiceObj) &&
              isObject((invoiceObj as Record<string, unknown>).subscription)
            ? ((
                (invoiceObj as Record<string, unknown>).subscription as Record<
                  string,
                  unknown
                >
              ).id as string | undefined)
            : undefined;

      const invoiceId =
        isObject(invoiceObj) &&
        typeof (invoiceObj as Record<string, unknown>).id === "string"
          ? (invoiceObj as Record<string, unknown>).id
          : undefined;

      const invoiceMetadata =
        isObject(invoiceObj) &&
        isObject((invoiceObj as Record<string, unknown>).metadata)
          ? ((invoiceObj as Record<string, unknown>).metadata as Record<
              string,
              unknown
            >)
          : undefined;

      const invoiceCustomerEmail =
        isObject(invoiceObj) &&
        typeof (invoiceObj as Record<string, unknown>).customer_email ===
          "string"
          ? ((invoiceObj as Record<string, unknown>).customer_email as string)
          : null;

      console.log(
        "[stripe] invoice.payment_succeeded invoice:",
        invoiceId,
        "metadata:",
        invoiceMetadata
      );

      if (invoiceSubscriptionId) {
        try {
          const sub = (await stripe.subscriptions.retrieve(
            invoiceSubscriptionId
          )) as unknown as Stripe.Subscription;

          console.log(
            "[stripe] invoice -> subscription:",
            isObject(sub) &&
              typeof (sub as Record<string, unknown>).id === "string"
              ? (sub as Record<string, unknown>).id
              : undefined,
            "metadata:",
            sub.metadata
          );

          // SAFELY read current_period_end from runtime object
          const subAsRecord = sub as unknown as Record<string, unknown>;
          let periodEnd: Date | null = null;
          if (typeof subAsRecord.current_period_end === "number") {
            periodEnd = new Date(
              (subAsRecord.current_period_end as number) * 1000
            );
          } else if (
            isObject(invoiceObj) &&
            typeof (invoiceObj as Record<string, unknown>).period_end ===
              "number"
          ) {
            periodEnd = new Date(
              ((invoiceObj as Record<string, unknown>).period_end as number) *
                1000
            );
          }

          // Safe metadata extraction for org id
          let orgId: string | null = null;
          if (
            isObject(sub.metadata) &&
            typeof (sub.metadata as Record<string, unknown>).organizationId ===
              "string"
          ) {
            orgId = (sub.metadata as Record<string, unknown>)
              .organizationId as string;
          } else if (
            invoiceMetadata &&
            typeof invoiceMetadata.organizationId === "string"
          ) {
            orgId = invoiceMetadata.organizationId as string;
          }

          if (!orgId) {
            const maybeSubCustomer = extractCustomer(sub as unknown);
            orgId = await findOrgIdFromCustomer(
              maybeSubCustomer ?? undefined,
              invoiceCustomerEmail ?? null
            );
            if (orgId)
              console.log(
                "[stripe] invoice.payment_succeeded -> mapped org via customer to",
                orgId
              );
          }

          // read status safely
          let subStatus: string | null = null;
          if (
            isObject(sub) &&
            typeof (sub as Record<string, unknown>).status === "string"
          ) {
            subStatus = (sub as Record<string, unknown>).status as string;
          }

          if (orgId) await safeUpdateOrg(orgId, subStatus, periodEnd);
          else
            console.warn(
              "[stripe] invoice.payment_succeeded: no org metadata and could not map customer"
            );
        } catch (err) {
          console.error(
            "[stripe] failed to handle invoice.payment_succeeded for subscription",
            invoiceSubscriptionId,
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
      const subscriptionObj = event.data.object as unknown;
      const subscription = subscriptionObj as unknown as Stripe.Subscription;

      console.log(
        "[stripe] subscription lifecycle event:",
        event.type,
        "id:",
        isObject(subscription) &&
          typeof (subscription as Record<string, unknown>).id === "string"
          ? (subscription as Record<string, unknown>).id
          : undefined,
        "metadata:",
        subscription.metadata,
        "status:",
        isObject(subscription) &&
          typeof (subscription as Record<string, unknown>).status === "string"
          ? (subscription as Record<string, unknown>).status
          : undefined
      );

      // compute period end safely
      let periodEnd: Date | null = null;
      const subscriptionRec = subscription as unknown as Record<
        string,
        unknown
      >;
      if (typeof subscriptionRec.current_period_end === "number")
        periodEnd = new Date(
          (subscriptionRec.current_period_end as number) * 1000
        );

      // Safe read of organizationId from metadata
      let orgId: string | null = null;
      if (
        isObject(subscription.metadata) &&
        typeof (subscription.metadata as Record<string, unknown>)
          .organizationId === "string"
      ) {
        orgId = (subscription.metadata as Record<string, unknown>)
          .organizationId as string;
      } else {
        const maybeSubscriptionCustomer = extractCustomer(
          subscription as unknown
        );
        orgId = await findOrgIdFromCustomer(
          maybeSubscriptionCustomer ?? undefined,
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
            : isObject(subscription) &&
                typeof (subscription as Record<string, unknown>).status ===
                  "string"
              ? ((subscription as Record<string, unknown>).status as string)
              : null;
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
