// scripts/migrate-image-keys.mjs
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const S3_BUCKET = process.env.S3_BUCKET || "Job-saas";

/**
 * Try to extract the S3 object key from many possible stored formats:
 * - absolute URL: https://.../storage/v1/object/public/<bucket>/<key>  (or s3 host)
 * - "storage/v1/s3/<bucket>/<key>"
 * - "storage/v1/object/public/<bucket>/<key>"
 * - "<bucket>/<key>" (e.g., "Job-saas/jobs/...")
 * - "jobs/..." (already a key)
 * Returns the normalized key (without bucket), e.g. "jobs/dir/file.png" or null.
 */
function extractKey(value) {
  if (!value) return null;
  const v = String(value).trim();
  if (!v) return null;

  // If absolute URL, get pathname
  let pathname = v;
  try {
    if (/^https?:\/\//i.test(v)) {
      const u = new URL(v);
      pathname = u.pathname || "";
    }
  } catch {
    // not a valid URL - treat v as path
    pathname = v;
  }

  // remove leading slash
  if (pathname.startsWith("/")) pathname = pathname.slice(1);

  // 1) storage/v1/object/public/<bucket>/<key>
  const publicPrefix = "storage/v1/object/public/";
  if (pathname.startsWith(publicPrefix)) {
    const remainder = pathname.slice(publicPrefix.length); // "<bucket>/<key>"
    const idx = remainder.indexOf("/");
    if (idx >= 0) return remainder.slice(idx + 1);
    return remainder; // unlikely
  }

  // 2) storage/v1/s3/<bucket>/<key>
  const s3Prefix = "storage/v1/s3/";
  if (pathname.startsWith(s3Prefix)) {
    const remainder = pathname.slice(s3Prefix.length); // "<bucket>/<key>"
    const idx = remainder.indexOf("/");
    if (idx >= 0) return remainder.slice(idx + 1);
    return remainder;
  }

  // 3) If it starts with bucket name, strip it
  if (pathname.startsWith(`${S3_BUCKET}/`)) {
    return pathname.slice(S3_BUCKET.length + 1);
  }

  // 4) If it already starts with "jobs/", it's likely already the key
  const jobsIndex = pathname.indexOf("jobs/");
  if (jobsIndex >= 0) {
    return pathname.slice(jobsIndex);
  }

  // 5) If nothing matched but value contains bucket somewhere, try to take remainder after bucket
  const bucketPos = pathname.indexOf(`${S3_BUCKET}/`);
  if (bucketPos >= 0) {
    return pathname.slice(bucketPos + S3_BUCKET.length + 1);
  }

  // 6) As a last resort, if it's a simple filename or path without bucket, return it
  // but only if there's at least one slash (a path)
  if (pathname.includes("/")) return pathname;

  return null;
}

async function main() {
  console.log("S3_BUCKET =", S3_BUCKET);
  const jobs = await prisma.job.findMany({
    select: { id: true, slug: true, coverImageUrl: true, missionImageUrl: true },
  });

  for (const job of jobs) {
    const updates = {};
    if (job.coverImageUrl) {
      const key = extractKey(job.coverImageUrl);
      if (key && key !== job.coverImageUrl) {
        updates.coverImageUrl = key;
      }
    }
    if (job.missionImageUrl) {
      const key2 = extractKey(job.missionImageUrl);
      if (key2 && key2 !== job.missionImageUrl) {
        updates.missionImageUrl = key2;
      }
    }

    if (Object.keys(updates).length > 0) {
      console.log(`Updating job ${job.id} (${job.slug}) with:`, updates);
      await prisma.job.update({ where: { id: job.id }, data: updates });
    }
  }

  console.log("Migration complete.");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
