import { prisma } from "@/lib/prisma";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { signToken } from "@/app/lib/auth";

export async function POST(req: Request) {
  try {
    const { companyName, subdomain, email, password } = await req.json();

    if (!companyName || !subdomain || !email || !password) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    // Check if organization with subdomain already exists
    const existingOrg = await prisma.organization.findUnique({
      where: { subdomain },
    });

    if (existingOrg) {
      return NextResponse.json({ error: "Subdomain already taken" }, { status: 400 });
    }

    // Check if user with email already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: "Email already registered" }, { status: 400 });
    }

    // Hash password
    const hashedPassword = await hash(password, 12);

    // Create organization and admin user in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: companyName,
          subdomain,
          subscriptionStatus: "FREE",
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash: hashedPassword,
          role: "ADMIN",
          organizationId: organization.id,
        },
      });

      return { organization, user };
    });

    // create token payload and sign token
    const payload = {
      userId: result.user.id,
      organizationId: result.organization.id,
      email: result.user.email,
      role: result.user.role,
    };

    const token = signToken(payload);

    return NextResponse.json({
      success: true,
      token,
      organization: {
        id: result.organization.id,
        name: result.organization.name,
        subdomain: result.organization.subdomain,
      },
    });
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
