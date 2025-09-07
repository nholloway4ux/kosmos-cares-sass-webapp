import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { orgName, email, password } = await req.json();

    // Hash password
    const hashed = await bcrypt.hash(password, 10);

    // Create organization
    const organization = await prisma.organization.create({
      data: {
        organization_name: orgName,
        subdomain: orgName.toLowerCase().replace(/\s+/g, "-"),
      },
    });

    // Create first HR admin user
    await prisma.user.create({
      data: {
        email,
        password_hash: hashed,
        role: "HR_ADMIN",
        organization_id: organization.organization_id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Signup failed" }, { status: 500 });
  }
}
