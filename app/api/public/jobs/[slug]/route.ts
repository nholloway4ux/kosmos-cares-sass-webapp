import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: Request,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;
  const job = await prisma.job.findUnique({
    where: { slug },
    include: { organization: true },
  });

  if (!job || job.status !== "PUBLISHED") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    job: {
      title: job.title,
      description: job.description,
      location: job.location,
      salary: job.salary,
      employmentType: job.employmentType,
      remote: job.remote,
      benefits: job.benefits,
      responsibilities: job.responsibilities,
      qualifications: job.qualifications,
      niceToHave: job.niceToHave,
      aboutCompany: job.aboutCompany,
      companySize: job.companySize,
      industry: job.industry,
      founded: job.founded,
      website: job.website,
      // use the per-job recruiterEmail (matches Prisma model)
      recruiterEmail: job.recruiterEmail ?? null,
      organization: {
        name: job.organization?.name ?? null,
        slug: job.organization?.subdomain ?? null,
      },
      createdAt: job.createdAt,
    },
  });
}
