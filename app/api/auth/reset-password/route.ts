import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { prisma } from "../../../../lib/prisma";

export async function POST(req: Request) {
  try {
    const { token, password } = await req.json();
    if (!token || !password)
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });

    const secret = process.env.NEXTAUTH_SECRET ?? "";
    let payload: any;
    try {
      payload = jwt.verify(token, secret);
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 400 }
      );
    }

    const userId = payload.userId;
    const user = await prisma.user.findUnique({ where: { user_id: userId } });
    if (!user)
      return NextResponse.json({ error: "User not found" }, { status: 404 });

    const hash = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { user_id: userId },
      data: { password_hash: hash },
    });

    return NextResponse.json({}, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
