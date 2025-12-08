import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/app/lib/auth";
import slugify from "slugify";
import { JobStatus, Prisma } from "@prisma/client";
import { uploadBufferToS3 } from "@/lib/s3";

type BenefitItem = { heading?: string; subheading?: string; icon?: string };

type JobPostBody = {
  title: string;
  description: string;
  location: string;
  requirements?: string;
  recruiterEmail?: string | null;
  salary?: string | null;
  employmentType?: string | null;
  responsibilities?: string | null;
  qualifications?: string | null;
  niceToHave?: string | null;
  aboutCompany?: string | null;
  companySize?: string | null;
  industry?: string | null;
  founded?: string | null;
  website?: string | null;
  missionValues?: string | null;
  expiryDate?: string | null;
  jobSetting?: string | null;
  benefitsList?: string | BenefitItem[];
  status?: string | null;
};

export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const payload = verifyToken(token);

  if (!payload)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const page = parseInt(url.searchParams.get("page") ?? "1");
  const limit = parseInt(url.searchParams.get("limit") ?? "10");
  const status = url.searchParams.get("status");

  const skip = (page - 1) * limit;

  const where: Prisma.JobWhereInput = {
    organizationId: payload.organizationId,
  };
  if (status && status !== "ALL") {
    if ((Object.values(JobStatus) as string[]).includes(status)) {
      where.status = status as JobStatus;
    }
  }

  const total = await prisma.job.count({ where });

  const jobs = await prisma.job.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip,
    take: limit,
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      createdAt: true,
      recruiterEmail: true,
      location: true,
    },
  });

  return NextResponse.json({
    jobs,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const payload = verifyToken(token);

  if (!payload)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contentType = (req.headers.get("content-type") || "").toLowerCase();

  const toString = (v: FormDataEntryValue | null | undefined) =>
    v == null ? null : typeof v === "string" ? v : (v as File).name || null;

  let bodyData: Partial<JobPostBody> = {};
  let coverImageFile: File | null = null;
  let missionImageFile: File | null = null;

  try {
    if (contentType.startsWith("multipart/form-data")) {
      const formData = await req.formData();

      // before building bodyData, read and normalize benefitsList
      const benefitsEntry = formData.get("benefitsList");
      const benefitsListValue =
        typeof benefitsEntry === "string" ? benefitsEntry : undefined;

      bodyData = {
        title: toString(formData.get("title")) || undefined,
        description: toString(formData.get("description")) || undefined,
        location: toString(formData.get("location")) || undefined,
        requirements: toString(formData.get("requirements")) || undefined,
        recruiterEmail: toString(formData.get("recruiterEmail")) || undefined,
        salary: toString(formData.get("salary")) || undefined,
        employmentType: toString(formData.get("employmentType")) || undefined,
        responsibilities:
          toString(formData.get("responsibilities")) || undefined,
        qualifications: toString(formData.get("qualifications")) || undefined,
        niceToHave: toString(formData.get("niceToHave")) || undefined,
        aboutCompany: toString(formData.get("aboutCompany")) || undefined,
        companySize: toString(formData.get("companySize")) || undefined,
        industry: toString(formData.get("industry")) || undefined,
        founded: toString(formData.get("founded")) || undefined,
        website: toString(formData.get("website")) || undefined,
        missionValues: toString(formData.get("missionValues")) || undefined,
        expiryDate: toString(formData.get("expiryDate")) || undefined,
        jobSetting: toString(formData.get("jobSetting")) || undefined,
        status: toString(formData.get("status")) || undefined,
        benefitsList: benefitsListValue,
      };

      const cover = formData.get("coverImage");
      const mission = formData.get("missionImage");
      if (cover && cover instanceof File) coverImageFile = cover;
      if (mission && mission instanceof File) missionImageFile = mission;
    } else {
      bodyData = (await req.json()) as JobPostBody;
    }
  } catch (parseErr) {
    console.error("[jobs POST] body parse error:", parseErr);
    return NextResponse.json(
      { error: "Unable to parse request body" },
      { status: 400 }
    );
  }

  const {
    title,
    description,
    location,
    requirements,
    recruiterEmail,
    salary,
    employmentType,
    responsibilities,
    qualifications,
    niceToHave,
    aboutCompany,
    companySize,
    industry,
    founded,
    website,
    missionValues,
    expiryDate,
    jobSetting,
    benefitsList,
    status,
  } = bodyData as JobPostBody;

  if (!title || !description || !location) {
    return NextResponse.json(
      { error: "Title, description, and location are required" },
      { status: 400 }
    );
  }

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

  if (organization.subscriptionStatus === "ACTIVE") {
    if (payload.role === "ADMIN") {
      finalStatus =
        status === "PUBLISHED" ? JobStatus.PUBLISHED : JobStatus.DRAFT;
    } else if (payload.role === "EDITOR") {
      finalStatus = JobStatus.DRAFT;
    }
  }

  const slugBase = slugify(title, { lower: true, strict: true }).slice(0, 100);
  let slug = slugBase;
  let i = 0;
  while (await prisma.job.findUnique({ where: { slug } })) {
    i++;
    slug = `${slugBase}-${i}`;
  }

  // Parse benefitsList safely
  let parsedBenefits: BenefitItem[] = [];
  try {
    if (typeof benefitsList === "string" && benefitsList.trim()) {
      parsedBenefits = JSON.parse(benefitsList) as BenefitItem[];
    } else if (Array.isArray(benefitsList)) {
      parsedBenefits = benefitsList as BenefitItem[];
    } else {
      parsedBenefits = [];
    }
  } catch (e) {
    console.warn(
      "[jobs POST] benefitsList JSON parse failed, storing as empty array",
      e
    );
    parsedBenefits = [];
  }

  // Upload images to S3 (if provided) and get signed URLs
  let coverImageUrl: string | null = null;
  let missionImageUrl: string | null = null;
  try {
    const timestamp = Date.now();
    if (coverImageFile) {
      const arr = await coverImageFile.arrayBuffer();
      const buffer = Buffer.from(arr);
      const extension = (coverImageFile.type?.split("/")[1] || "jpg").split(
        "+"
      )[0];
      const key = `jobs/${slug}/cover-${timestamp}.${extension}`;
      await uploadBufferToS3({
        buffer,
        key,
        contentType: coverImageFile.type || "application/octet-stream",
      });
      // Store the S3 object key in DB (not a signed URL)
      coverImageUrl = key;
    }
    if (missionImageFile) {
      const arr = await missionImageFile.arrayBuffer();
      const buffer = Buffer.from(arr);
      const extension = (missionImageFile.type?.split("/")[1] || "jpg").split(
        "+"
      )[0];
      const key = `jobs/${slug}/mission-${timestamp}.${extension}`;
      await uploadBufferToS3({
        buffer,
        key,
        contentType: missionImageFile.type || "application/octet-stream",
      });
      missionImageUrl = key;
    }
  } catch (uploadErr) {
    console.error("[jobs POST] S3 upload error:", uploadErr);
    return NextResponse.json(
      { error: "Failed to upload images" },
      { status: 500 }
    );
  }

  try {
    const job = await prisma.job.create({
      data: {
        title,
        description,
        location,
        requirements: requirements || "",
        recruiterEmail: recruiterEmail || null,
        salary: salary || null,
        employmentType: employmentType || null,
        responsibilities: responsibilities || null,
        qualifications: qualifications || null,
        niceToHave: niceToHave || null,
        aboutCompany: aboutCompany || null,
        companySize: companySize || null,
        industry: industry || null,
        founded: founded || null,
        website: website || null,
        missionValues: missionValues || null,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        jobSetting: jobSetting || null,
        benefitsList: parsedBenefits,
        coverImageUrl,
        missionImageUrl,
        status: finalStatus,
        slug,
        organizationId: payload.organizationId,
      },
    });

    return NextResponse.json({ job }, { status: 201 });
  } catch (err) {
    console.error("[jobs POST] prisma create error:", err);
    return NextResponse.json(
      { error: "Failed to create job" },
      { status: 500 }
    );
  }
}
