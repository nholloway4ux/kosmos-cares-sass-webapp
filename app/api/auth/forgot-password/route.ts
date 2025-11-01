import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { prisma } from "../../../../lib/prisma";
import { sendResetEmail } from "../../../lib/mailer";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 });

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Don't reveal whether email exists
      return NextResponse.json({}, { status: 200 });
    }

    const secret = process.env.NEXTAUTH_SECRET ?? "";
    const token = jwt.sign({ userId: user.userId }, secret, { expiresIn: "1h" });

    const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
    const resetUrl = `${base}/reset-password/${token}`;

    await sendResetEmail(email, resetUrl);

    return NextResponse.json({}, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}