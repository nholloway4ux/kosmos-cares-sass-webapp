import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signToken } from "@/app/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = body;

    console.log("[LOGIN] POST received:", { email, hasPassword: !!password });

    if (!email || !password) {
      console.log("[LOGIN] Missing fields");
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });

    if (!user) {
      console.log("[LOGIN] No user found for email:", email);
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    console.log("[LOGIN] User found:", {
      id: user.id,
      email: user.email,
      organizationId: user.organizationId,
    });

    const ok = await bcrypt.compare(password, user.passwordHash);
    console.log("[LOGIN] Password comparison result for", email, ":", ok);

    if (!ok) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    const tokenPayload = {
      userId: user.id,
      organizationId: user.organizationId,
      email: user.email,
      role: user.role,
    };

    const token = signToken(tokenPayload);

    console.log(
      "[LOGIN] Token generated (first 32 chars):",
      token?.slice(0, 32)
    );

    const organizationSlug = user.organization?.subdomain ?? null;

    // Create a response and set an httpOnly cookie with the token
    const res = NextResponse.json({ token, organizationSlug });

    // set cookie (httpOnly so client JS cannot read it), valid for 24h
    res.cookies.set({
      name: "jwt",
      value: token,
      httpOnly: true,
      path: "/",
      maxAge: 24 * 60 * 60, // 24h in seconds
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
