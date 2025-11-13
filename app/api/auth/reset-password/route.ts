import { NextResponse, type NextRequest } from "next/server";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { prisma } from "../../../../lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const { token, password } = await request.json();
    if (!token || !password)
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });

    const secret = process.env.NEXTAUTH_SECRET ?? "";
    let payload: { userId: string } | undefined;
    try {
      // jwt.verify can return string | JwtPayload | undefined; treat as unknown and validate shape
      const verified = jwt.verify(token, secret) as unknown;
      if (typeof verified === "object" && verified !== null) {
        const v = verified as Record<string, unknown>;
        if (typeof v.userId === "string") {
          payload = { userId: v.userId };
        } else {
          return NextResponse.json(
            { error: "Invalid token payload" },
            { status: 400 }
          );
        }
      } else {
        return NextResponse.json(
          { error: "Invalid token payload" },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 400 }
      );
    }

    // payload is validated above
    const userId = payload.userId;
    // Use Prisma model field names (camelCase)
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user)
      return NextResponse.json({ error: "User not found" }, { status: 404 });

    const hash = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: hash },
    });

    return NextResponse.json({}, { status: 200 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "Server error: " + msg },
      { status: 500 }
    );
  }
}
