import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/app/lib/auth";
import { hash } from "bcryptjs";

export async function POST(req: Request) {
  try {
    const auth = req.headers.get("authorization") ?? "";
    const token = auth.replace(/^Bearer\s+/i, "");
    const payload = verifyToken(token);

    if (!payload || payload.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { email, role } = await req.json();

    if (!email || !role || !["EDITOR", "VIEWER"].includes(role)) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "User already exists" },
        { status: 400 }
      );
    }

    // Create temporary password (in production, send invite email)
    const tempPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await hash(tempPassword, 12);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: hashedPassword,
        role,
        organizationId: payload.organizationId,
      },
    });

    // TODO: Send invite email with temporary password

    return NextResponse.json({
      success: true,
      user: { id: user.id, email: user.email, role: user.role },
      tempPassword, // Remove in production
    });
  } catch (error) {
    console.error("Invite error:", error);
    return NextResponse.json(
      { error: "Failed to invite member" },
      { status: 500 }
    );
  }
}
