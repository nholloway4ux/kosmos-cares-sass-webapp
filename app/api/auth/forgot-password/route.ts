import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mailer";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    if (!email)
      return NextResponse.json({ error: "Email required" }, { status: 400 });

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Don't reveal whether email exists
      return NextResponse.json({}, { status: 200 });
    }

    const secret = process.env.NEXTAUTH_SECRET ?? "";
    const token = jwt.sign({ userId: user.organizationId }, secret, {
      expiresIn: "1h",
    });

    const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
    const resetUrl = `${base}/reset-password/${token}`;

    // Send a simple reset email using the shared sendEmail helper
    await sendEmail({
      to: email,
      subject: "Reset your password",
      text: `You requested a password reset. Open this link to reset your password: ${resetUrl}`,
      html: `<p>You requested a password reset. Click the link below to reset your password (expires in 1 hour):</p>
             <p><a href="${resetUrl}">${resetUrl}</a></p>`,
    });

    return NextResponse.json({}, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: "Server error" + err }, { status: 500 });
  }
}
