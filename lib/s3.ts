// lib/s3.ts
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const {
  S3_ENDPOINT,
  S3_REGION,
  S3_ACCESS_KEY_ID,
  S3_SECRET_ACCESS_KEY,
  S3_BUCKET,
  S3_SIGNED_URL_EXPIRES_SECONDS,
} = process.env;

if (
  !S3_ENDPOINT ||
  !S3_REGION ||
  !S3_ACCESS_KEY_ID ||
  !S3_SECRET_ACCESS_KEY ||
  !S3_BUCKET
) {
  throw new Error(
    "Missing S3 config. Please set S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET in env."
  );
}

// Normalize endpoint for S3-compatible (Supabase) by stripping any trailing '/storage/v1/s3'
const normalizedEndpoint = S3_ENDPOINT.replace(/\/storage\/v1\/s3\/?$/i, "");

// Create S3 client for S3-compatible endpoint
export const s3Client = new S3Client({
  region: S3_REGION,
  endpoint: normalizedEndpoint,
  credentials: {
    accessKeyId: S3_ACCESS_KEY_ID,
    secretAccessKey: S3_SECRET_ACCESS_KEY,
  },
  forcePathStyle: true,
});

export async function uploadBufferToS3({
  buffer,
  key,
  contentType,
}: {
  buffer: Buffer;
  key: string;
  contentType?: string;
}): Promise<void> {
  const cmd = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  });
  await s3Client.send(cmd);
}

export async function getSignedGetUrl(key: string, expiresInSeconds?: number) {
  const cmd = new GetObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
  });
  const expires = Number(
    expiresInSeconds ?? S3_SIGNED_URL_EXPIRES_SECONDS ?? 60 * 60 * 24 * 7
  );
  return getSignedUrl(s3Client, cmd, { expiresIn: expires });
}

/**
 * Build the Supabase public object URL for a key.
 * This returns a URL in the form:
 *   <baseHost>/storage/v1/object/public/<bucket>/<key>
 *
 * We derive the base host from S3_ENDPOINT by stripping '/storage/v1/s3'
 * and also replacing '.storage.' -> '.' so '...storage.supabase.co' becomes '...supabase.co'
 * which matches the public URL host observed in your environment.
 */
export function getPublicUrl(key: string) {
  if (!key) return null;
  // normalizedEndpoint already has '/storage/v1/s3' removed
  const base = normalizedEndpoint.replace(/\.storage\./i, ".");
  // ensure no trailing slash
  const host = base.replace(/\/$/, "");
  return `${host}/storage/v1/object/public/${S3_BUCKET}/${key}`;
}
