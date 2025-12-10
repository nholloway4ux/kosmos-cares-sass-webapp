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
  // Prefer Supabase REST upload when a service role key is provided.
  // Create an env var SUPABASE_SERVICE_ROLE_KEY containing your Supabase "service_role" key.
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_KEY ??
    null;

  // Ensure body is a Uint8Array for fetch body compatibility
  const bodyData =
    buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  if (supabaseServiceKey) {
    // REST upload URL (Supabase Storage REST)
    const base = normalizedEndpoint.replace(/\/$/, "");
    const uploadUrl = `${base}/storage/v1/object/${S3_BUCKET}/${encodeURIComponent(
      key
    )}`;

    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${supabaseServiceKey}`,
        "Content-Type": contentType || "application/octet-stream",
      },
      body: bodyData as unknown as BodyInit,
    });

    const text = await res.text();
    if (!res.ok) {
      // Include the response text to help debugging
      throw new Error(
        `[s3 upload - rest] upload failed: ${res.status} ${text}`
      );
    }
    return;
  }

  // No Supabase service key available — try S3-compatible SDK upload.
  const cmd = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  });

  try {
    await s3Client.send(cmd);
    return;
  } catch (err: unknown) {
    // Log useful diagnostics from SDK error if available.
    try {
      type SdkErrorBody =
        | { transformToString?: () => Promise<string> }
        | AsyncIterable<Uint8Array>
        | unknown;
      interface SdkErrorLike {
        $response?: { body?: SdkErrorBody };
      }

      const sdkErr = err as SdkErrorLike;
      const respBody = sdkErr.$response?.body;

      if (respBody) {
        if (
          typeof (respBody as { transformToString?: unknown })
            .transformToString === "function"
        ) {
          const text = await (
            respBody as { transformToString: () => Promise<string> }
          ).transformToString();
          console.error("[s3 upload] SDK error response body:", text);
        } else if (
          typeof (respBody as AsyncIterable<Uint8Array>)[
            Symbol.asyncIterator
          ] === "function"
        ) {
          let bodyStr = "";
          for await (const chunk of respBody as AsyncIterable<Uint8Array>) {
            bodyStr += Buffer.isBuffer(chunk)
              ? chunk.toString("utf8")
              : chunk instanceof Uint8Array
                ? Buffer.from(chunk).toString("utf8")
                : String(chunk);
          }
          console.error("[s3 upload] SDK error response body:", bodyStr);
        } else {
          console.error(
            "[s3 upload] SDK error, response body not iterable or transformable:",
            respBody
          );
        }
      } else {
        console.error("[s3 upload] SDK error (no $response.body):", sdkErr);
      }
    } catch (readErr: unknown) {
      console.error("[s3 upload] failed to read SDK error body:", readErr);
    }

    // Re-throw original SDK error so caller sees original problem
    throw err;
  }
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
