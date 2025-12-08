import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/app/lib/auth";
import { uploadBufferToS3, getSignedGetUrl, getPublicUrl } from "@/lib/s3";
import { JobStatus, Prisma } from "@prisma/client";

const { S3_BUCKET } = process.env;

type BenefitItem = { heading?: string; subheading?: string; icon?: string };

/** Read token from Authorization header or fallback to cookie 'jwt' */
function getTokenFromReq(req: Request) {
  const authHeader = req.headers.get("authorization") ?? "";
  const tokenFromHeader = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (tokenFromHeader) return tokenFromHeader;

  const cookieHeader = req.headers.get("cookie") ?? "";
  const match = cookieHeader.match(/(?:^|;\s*)jwt=([^;]+)/);
  if (match) return match[1];
  return "";
}

/** Normalize stored image references to S3 object key (copied from by-slug helper) */
function normalizeStoredToKey(stored?: string | null): string | null {
  if (!stored) return null;
  const trimmed = stored.trim();

  if (
    !/^https?:\/\//i.test(trimmed) &&
    !trimmed.startsWith("/storage") &&
    !trimmed.includes("/storage/v1")
  ) {
    if (S3_BUCKET && trimmed.startsWith(`${S3_BUCKET}/`)) {
      return trimmed.slice(S3_BUCKET.length + 1);
    }
    return trimmed;
  }

  try {
    let pathname = trimmed;
    if (/^https?:\/\//i.test(trimmed)) {
      const u = new URL(trimmed);
      pathname = u.pathname || "";
    }
    if (pathname.startsWith("/")) pathname = pathname.slice(1);

    if (pathname.startsWith("storage/v1/object/public/")) {
      const remainder = pathname.slice("storage/v1/object/public/".length);
      const idx = remainder.indexOf("/");
      if (idx >= 0) return remainder.slice(idx + 1);
    }

    if (pathname.startsWith("storage/v1/s3/")) {
      const remainder = pathname.slice("storage/v1/s3/".length);
      const idx = remainder.indexOf("/");
      if (idx >= 0) return remainder.slice(idx + 1);
      return null;
    }

    const parts = pathname.split("/");
    if (parts.length > 1 && S3_BUCKET && parts[0] === S3_BUCKET) {
      return parts.slice(1).join("/");
    }

    return pathname || null;
  } catch {
    return null;
  }
}

async function resolveToPublicUrl(
  stored?: string | null
): Promise<string | null> {
  if (!stored) return null;
  const key = normalizeStoredToKey(stored);
  if (key) {
    try {
      const publicUrl = getPublicUrl(key);
      if (publicUrl) return publicUrl;
    } catch {
      // ignore
    }
    try {
      const signed = await getSignedGetUrl(key);
      return signed;
    } catch {
      if (/^https?:\/\//i.test(stored)) return stored;
      return null;
    }
  }
  if (/^https?:\/\//i.test(stored)) return stored;
  return null;
}

function looksLikeUuid(v: string) {
  return /^[0-9a-fA-F]{8}\-[0-9a-fA-F]{4}\-[0-9a-fA-F]{4}\-[0-9a-fA-F]{4}\-[0-9a-fA-F]{12}$/.test(
    v
  );
}

/**
 * Extract identifier (slug or id) from request.
 * Prefer explicit params.slug if present, otherwise parse from URL path.
 */
function extractIdentifier(
  req: Request,
  params?: { slug?: string } | null
): string | null {
  if (params?.slug) return params.slug;

  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const jobsIndex = parts.findIndex((p) => p === "jobs");
    if (jobsIndex >= 0 && parts.length > jobsIndex + 1) {
      return decodeURIComponent(parts[jobsIndex + 1]);
    }
  } catch {
    // ignore parse errors
  }
  return null;
}

/**
 * Helper to resolve a job by either slug or id.
 * If identifier looks like a UUID, try id first; otherwise try slug.
 */
async function findJobByIdentifier(identifier: string) {
  if (looksLikeUuid(identifier)) {
    // try by id first
    const byId = await prisma.job.findUnique({
      where: { id: identifier },
      include: { organization: { select: { id: true, name: true } } },
    });
    if (byId) return byId;
  }
  // fallback to slug
  const bySlug = await prisma.job.findUnique({
    where: { slug: identifier },
    include: { organization: { select: { id: true, name: true } } },
  });
  return bySlug;
}

/**
 * GET /api/public/jobs/:slug
 * Accepts either slug or id as the segment. If job.status !== PUBLISHED,
 * only org members (token belongs to same organization) can preview.
 * Add ?debug=1 to return diagnostic JSON.
 */
export async function GET(
  req: Request,
  context: { params: { slug: string } | Promise<{ slug: string }> }
) {
  const params: { slug: string } = await Promise.resolve(context.params);
  const identifier = extractIdentifier(req, params);
  if (!identifier)
    return NextResponse.json({ error: "Missing id/slug" }, { status: 400 });

  // Resolve job by id-or-slug
  const job = await findJobByIdentifier(identifier);

  // gather token info early for debug
  const token = getTokenFromReq(req);
  const payload = token ? verifyToken(token) : null;

  // Debug mode: show what server sees (only when ?debug=1)
  try {
    const urlObj = new URL(req.url);
    if (urlObj.searchParams.get("debug") === "1") {
      return NextResponse.json({
        debug: true,
        identifier,
        gotAuthHeader: !!req.headers.get("authorization"),
        gotCookieHeader: !!req.headers.get("cookie"),
        gotTokenFromReq: !!token,
        tokenPayload: payload,
        jobFound: !!job,
        jobStatus: job?.status ?? null,
        jobOrg: job?.organizationId ?? null,
      });
    }
  } catch {
    // ignore debug errors
  }

  if (!job)
    return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const isOrgMemberPreview = !!(
    payload && payload.organizationId === job.organizationId
  );

  if (job.status !== "PUBLISHED" && !isOrgMemberPreview) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const coverImageUrl = await resolveToPublicUrl(job.coverImageUrl ?? null);
  const missionImageUrl = await resolveToPublicUrl(job.missionImageUrl ?? null);

  const responseJob = {
    ...job,
    coverImageUrl,
    missionImageUrl,
  };

  return NextResponse.json({ job: responseJob });
}

/**
 * PUT /api/public/jobs/:slug
 * Accepts JSON or multipart/form-data (for new images).
 * Requires ADMIN/EDITOR membership of the same org.
 * The :slug segment may be an id (UUID) or a slug.
 */
export async function PUT(
  req: Request,
  context: { params: { slug: string } | Promise<{ slug: string }> }
) {
  const params: { slug: string } = await Promise.resolve(context.params);
  const identifier = extractIdentifier(req, params);
  if (!identifier)
    return NextResponse.json({ error: "Missing id/slug" }, { status: 400 });

  const token = getTokenFromReq(req);
  const payload = token ? verifyToken(token) : null;
  if (!payload)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // find job (by id or slug)
  const job = await findJobByIdentifier(identifier);
  if (!job)
    return NextResponse.json({ error: "Job not found" }, { status: 404 });

  if (
    job.organizationId !== payload.organizationId ||
    (payload.role !== "ADMIN" && payload.role !== "EDITOR")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  const toString = (v: FormDataEntryValue | null | undefined) =>
    v == null ? null : typeof v === "string" ? v : (v as File).name || null;

  type JobUpdateBody = {
    title?: string | null;
    description?: string | null;
    location?: string | null;
    requirements?: string | null;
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
    status?: string | null;
    benefitsList?: string | null | BenefitItem[] | null;
  };

  let bodyData: JobUpdateBody = {};
  let coverImageFile: File | null = null;
  let missionImageFile: File | null = null;

  try {
    if (contentType.startsWith("multipart/form-data")) {
      const formData = await req.formData();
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
      bodyData = await req.json();
    }
  } catch (parseErr) {
    console.error("[jobs PUT] body parse error:", parseErr);
    return NextResponse.json(
      { error: "Unable to parse request body" },
      { status: 400 }
    );
  }

  // Parse benefitsList
  let parsedBenefits: BenefitItem[] | undefined;
  if (bodyData.benefitsList !== undefined) {
    try {
      if (
        typeof bodyData.benefitsList === "string" &&
        bodyData.benefitsList.trim()
      ) {
        parsedBenefits = JSON.parse(bodyData.benefitsList) as BenefitItem[];
      } else if (Array.isArray(bodyData.benefitsList)) {
        parsedBenefits = bodyData.benefitsList as BenefitItem[];
      } else {
        parsedBenefits = [];
      }
    } catch (e) {
      console.warn("[jobs PUT] benefitsList JSON parse failed", e);
      parsedBenefits = [];
    }
  }

  // Upload new images if provided
  let coverImageUrl: string | null | undefined = undefined;
  let missionImageUrl: string | null | undefined = undefined;

  try {
    const timestamp = Date.now();
    if (coverImageFile) {
      const arr = await coverImageFile.arrayBuffer();
      const buffer = Buffer.from(arr);
      const extension = (coverImageFile.type?.split("/")[1] || "jpg").split(
        "+"
      )[0];
      const key = `jobs/${job.slug}/cover-${timestamp}.${extension}`;
      await uploadBufferToS3({
        buffer,
        key,
        contentType: coverImageFile.type || "application/octet-stream",
      });
      coverImageUrl = key;
    }
    if (missionImageFile) {
      const arr = await missionImageFile.arrayBuffer();
      const buffer = Buffer.from(arr);
      const extension = (missionImageFile.type?.split("/")[1] || "jpg").split(
        "+"
      )[0];
      const key = `jobs/${job.slug}/mission-${timestamp}.${extension}`;
      await uploadBufferToS3({
        buffer,
        key,
        contentType: missionImageFile.type || "application/octet-stream",
      });
      missionImageUrl = key;
    }
  } catch (uploadErr) {
    console.error("[jobs PUT] S3 upload error:", uploadErr);
    return NextResponse.json(
      { error: "Failed to upload images" },
      { status: 500 }
    );
  }

  // Normalize value for Prisma JSON update
  const benefitsToSet:
    | Prisma.InputJsonValue
    | typeof Prisma.JsonNull
    | undefined =
    parsedBenefits !== undefined
      ? (parsedBenefits as Prisma.InputJsonValue)
      : job.benefitsList === null
        ? Prisma.JsonNull
        : (job.benefitsList as Prisma.InputJsonValue | undefined);

  const updated = await prisma.job.update({
    where: { id: job.id },
    data: {
      title: bodyData.title ?? job.title,
      description: bodyData.description ?? job.description,
      location: bodyData.location ?? job.location,
      requirements: bodyData.requirements ?? job.requirements,
      recruiterEmail: bodyData.recruiterEmail ?? job.recruiterEmail,
      salary: bodyData.salary ?? job.salary,
      employmentType: bodyData.employmentType ?? job.employmentType,
      responsibilities: bodyData.responsibilities ?? job.responsibilities,
      qualifications: bodyData.qualifications ?? job.qualifications,
      niceToHave: bodyData.niceToHave ?? job.niceToHave,
      aboutCompany: bodyData.aboutCompany ?? job.aboutCompany,
      companySize: bodyData.companySize ?? job.companySize,
      industry: bodyData.industry ?? job.industry,
      founded: bodyData.founded ?? job.founded,
      website: bodyData.website ?? job.website,
      missionValues: bodyData.missionValues ?? job.missionValues,
      expiryDate: bodyData.expiryDate
        ? new Date(bodyData.expiryDate)
        : job.expiryDate,
      jobSetting: bodyData.jobSetting ?? job.jobSetting,
      benefitsList: benefitsToSet,
      status: bodyData.status ? (bodyData.status as JobStatus) : job.status,
      coverImageUrl:
        coverImageUrl !== undefined ? coverImageUrl : job.coverImageUrl,
      missionImageUrl:
        missionImageUrl !== undefined ? missionImageUrl : job.missionImageUrl,
    },
  });

  return NextResponse.json({ job: updated });
}

/**
 * DELETE /api/public/jobs/:slug
 * Requires ADMIN role in the org
 */
export async function DELETE(
  req: Request,
  context: { params: { slug: string } | Promise<{ slug: string }> }
) {
  const params: { slug: string } = await Promise.resolve(context.params);
  const identifier = extractIdentifier(req, params);
  if (!identifier)
    return NextResponse.json({ error: "Missing id/slug" }, { status: 400 });

  const token = getTokenFromReq(req);
  const payload = token ? verifyToken(token) : null;
  if (!payload)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const job = await findJobByIdentifier(identifier);
  if (!job)
    return NextResponse.json({ error: "Job not found" }, { status: 404 });

  if (
    job.organizationId !== payload.organizationId ||
    payload.role !== "ADMIN"
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.job.delete({ where: { id: job.id } });
  return NextResponse.json({ message: "Job deleted" });
}
