import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/app/lib/auth";
import { getSignedGetUrl, getPublicUrl } from "@/lib/s3";

/**
 * Local alias for S3 bucket from env — use null when missing so TypeScript knows it may be absent.
 * We don't default to empty string because that would make startsWith("") always true.
 */
const bucket = process.env.S3_BUCKET ?? null;

/**
 * Helper to normalize stored image references in DB to an S3 object key.
 *
 * Supported stored formats:
 * - Plain object key: "jobs/<slug>/cover-...png"
 * - Supabase storage S3 path: "storage/v1/s3/<bucket>/jobs/..."
 * - Supabase public storage path: "/storage/v1/object/public/<bucket>/jobs/..."
 * - Full absolute signed URL: "https://.../storage/v1/object/public/<bucket>/jobs/..." or S3 URL with key in path
 *
 * Returns either:
 * - a normalized object key (e.g. "jobs/..." ) suitable to pass to getSignedGetUrl(), or
 * - null if nothing can be derived.
 */
function normalizeStoredToKey(stored?: string | null): string | null {
  if (!stored) return null;

  const trimmed = stored.trim();

  // If it already looks like a simple key (no protocol, does not start with '/storage' and does not contain 'http')
  if (
    !/^https?:\/\//i.test(trimmed) &&
    !trimmed.startsWith("/storage") &&
    !trimmed.includes("/storage/v1")
  ) {
    // e.g. "jobs/<slug>/cover-...png" or "Job-saas/jobs/..." — if bucket prefix is present, strip it
    // If someone stored "Job-saas/jobs/..." we should remove the "Job-saas/" prefix because we pass Key relative to bucket.
    if (bucket && trimmed.startsWith(bucket + "/")) {
      return trimmed.slice(bucket.length + 1);
    }
    return trimmed;
  }

  // If it's a URL or a path that includes /storage/v1/..., try to extract the key part after the bucket.
  try {
    // If stored is an absolute URL, create URL object
    let pathname = trimmed;
    if (/^https?:\/\//i.test(trimmed)) {
      const u = new URL(trimmed);
      pathname = u.pathname || "";
    }

    // Normalize leading slash
    if (pathname.startsWith("/")) pathname = pathname.slice(1);

    // Common Supabase public storage path:
    // storage/v1/object/public/<bucket>/<key>
    if (pathname.startsWith("storage/v1/object/public/")) {
      // remainder: "<bucket>/<key>"
      const remainder = pathname.slice("storage/v1/object/public/".length);
      const idx = remainder.indexOf("/");
      if (idx >= 0) return remainder.slice(idx + 1);
    }

    // Supabase S3 path pattern you reported:
    // storage/v1/s3/<bucket>/<key>
    if (pathname.startsWith("storage/v1/s3/")) {
      const remainder = pathname.slice("storage/v1/s3/".length);
      const idx = remainder.indexOf("/");
      if (idx >= 0) return remainder.slice(idx + 1);
      // If no slash, remainder is bucket only (unlikely)
      return null;
    }

    // If URL path contains the bucket name as first segment: "<bucket>/<key>"
    // e.g., "Job-saas/jobs/..."
    const parts = pathname.split("/");
    if (parts.length > 1 && bucket && parts[0] === bucket) {
      return parts.slice(1).join("/");
    }

    // Fallback: return entire pathname (without a leading slash)
    return pathname || null;
  } catch {
    return null;
  }
}

/**
 * Convert any stored value into a final public URL:
 * - If DB stored a key (jobs/...), call getSignedGetUrl(key).
 * - If DB stored a path/URL, extract key then call getSignedGetUrl.
 * - If getSignedGetUrl fails, fall back to the original value if it's already an http(s) URL.
 */
async function resolveToPublicUrl(
  stored?: string | null
): Promise<string | null> {
  if (!stored) return null;

  // Try to extract an object key first
  const key = normalizeStoredToKey(stored);
  if (key) {
    // Prefer to return a public object URL for a public bucket (no presign/expiry)
    try {
      const publicUrl = getPublicUrl(key);
      if (publicUrl) return publicUrl;
    } catch (err) {
      console.warn(
        "[by-slug] getPublicUrl failed, falling back to signed URL:",
        err
      );
    }

    // Fallback: attempt presigned URL
    try {
      const signed = await getSignedGetUrl(key);
      return signed;
    } catch (err) {
      console.error(
        "[by-slug] failed to generate signed URL for key:",
        key,
        err
      );
      // If original value was an absolute URL, return it as fallback (could be expired)
      if (/^https?:\/\//i.test(stored)) return stored;
      return null;
    }
  }

  // If we couldn't extract a key but stored is an absolute URL, return it as-is
  if (/^https?:\/\//i.test(stored)) return stored;

  return null;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const resolved = await params;
  const slug = resolved?.slug;

  if (!slug) {
    return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  }

  // Find job
  const job = await prisma.job.findUnique({
    where: { slug },
    include: {
      organization: {
        select: { id: true, name: true },
      },
    },
  });

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  // Attach optional token to allow preview of drafts for org members
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const payload = token ? verifyToken(token) : null;
  const isOrgMemberPreview = !!(
    payload && payload.organizationId === job.organizationId
  );

  if (job.status !== "PUBLISHED" && !isOrgMemberPreview) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  // Resolve images to signed URLs (or fallback to original absolute URL if necessary)
  const coverImageUrl = await resolveToPublicUrl(job.coverImageUrl ?? null);
  const missionImageUrl = await resolveToPublicUrl(job.missionImageUrl ?? null);

  const responseJob = {
    ...job,
    coverImageUrl,
    missionImageUrl,
  };

  return NextResponse.json({ job: responseJob });
}
