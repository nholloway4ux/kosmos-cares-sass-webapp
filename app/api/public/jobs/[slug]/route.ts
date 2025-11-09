import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const { slug } = params;
  const job = await prisma.job.findUnique({
    where: { slug },
    include: { organization: true }, // changed from company -> organization
  });

  if (!job || job.status !== "PUBLISHED") return NextResponse.json({ error: "Not found" }, { status: 404 });

  // return sanitized public data
  return NextResponse.json({
    job: {
      title: job.title,
      description: job.description,
      location: (job as any).location,
      // recruiterEmail may or may not exist on your Job model — include if present
      recruiterEmail: (job as any).recruiterEmail ?? null,
      organization: { name: job.organization?.name ?? null, slug: job.organization?.subdomain ?? null },
      createdAt: job.createdAt,
    },
  });
}