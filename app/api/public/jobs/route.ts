import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/app/lib/auth";
import slugify from "slugify";
import { JobStatus } from "@prisma/client";

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const payload = verifyToken(token);
  if (!payload)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const jobs = await prisma.job.findMany({
    where: { organizationId: payload.organizationId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      createdAt: true,
      recruiterEmail: true,
    },
  });

  return NextResponse.json({ jobs });
}

export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const payload = verifyToken(token);
  if (!payload)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { title, description, location, requirements, recruiterEmail } = body;

  if (!title || !description) {
    return NextResponse.json(
      { error: "Title and description are required" },
      { status: 400 }
    );
  }

  // Determine job status based on user role and subscription
  const organization = await prisma.organization.findUnique({
    where: { id: payload.organizationId },
  });

  if (!organization) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404 }
    );
  }

  let finalStatus: JobStatus = JobStatus.DRAFT;

  // Only allow publishing if subscription is active
  if (organization.subscriptionStatus === "ACTIVE") {
    if (payload.role === "ADMIN") {
      finalStatus = JobStatus.PUBLISHED;
    } else if (payload.role === "EDITOR") {
      finalStatus = JobStatus.DRAFT;
    }
  }

  // Create unique slug
  const slugBase = slugify(title, { lower: true, strict: true }).slice(0, 100);
  let slug = slugBase;
  let i = 0;
  while (await prisma.job.findUnique({ where: { slug } })) {
    i++;
    slug = `${slugBase}-${i}`;
  }

  const job = await prisma.job.create({
    data: {
      title,
      description,
      location,
      requirements: requirements || "",
      recruiterEmail: recruiterEmail || null,
      status: finalStatus,
      slug,
      organizationId: payload.organizationId,
    },
  });

  return NextResponse.json({ job }, { status: 201 });
}
