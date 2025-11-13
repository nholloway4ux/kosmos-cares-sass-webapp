import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { verifyToken } from "@/app/lib/auth";

/**
 * Returns subscription status for the caller.
 * Accepts either:
 *  - Authorization: Bearer <JWT>  (our custom signed JWT)
 *  - NextAuth server session (fallback)
 */
export async function GET(req: Request) {
  try {
    // 1) Try Authorization header (Bearer JWT)
    const authHeader = req.headers.get("authorization") ?? "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.replace(/^Bearer\s+/i, "");
      const payload = verifyToken(token);
      if (!payload) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      // Prefer lookup by userId (token payload)
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        include: { organization: true },
      });

      if (!user || !user.organization) {
        return NextResponse.json(
          { error: "User/organization not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        status: user.organization.subscriptionStatus,
        endsAt: user.organization.subscriptionEndsAt,
      });
    }

    // 2) Fallback: try NextAuth session (server session)
    const session = await getServerSession();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { organization: true },
    });

    if (!user || !user.organization) {
      return NextResponse.json(
        { error: "User/organization not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      status: user.organization.subscriptionStatus,
      endsAt: user.organization.subscriptionEndsAt,
    });
  } catch (error) {
    console.error("Subscription status error:", error);
    return NextResponse.json(
      { error: "Failed to get subscription status" },
      { status: 500 }
    );
  }
}
