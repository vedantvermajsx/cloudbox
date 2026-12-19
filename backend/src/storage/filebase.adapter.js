import { createHash } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { createWriteStream, createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  CopyObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env.js";
import { UPLOAD_TTL } from "../constants/limits.js";

const s3 = new S3Client({
  endpoint: env.FILEBASE_ENDPOINT || "https://s3.filebase.io",
  region: env.FILEBASE_REGION || "auto",
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
  credentials: {
    accessKeyId: env.FILEBASE_ACCESS_KEY,
    secretAccessKey: env.FILEBASE_SECRET_KEY,
  },
});
const Bucket = env.FILEBASE_BUCKET;
const THUMB_BUCKET_MS = 15 * 60_000;

export const generateUploadUrl = (Key, ContentLength) =>
  getSignedUrl(s3, new PutObjectCommand({ Bucket, Key, ContentLength }), {
    expiresIn: UPLOAD_TTL,
  });

export function generateDownloadUrl(
  asset,
  attachment,
  keyOverride,
  contentTypeOverride,
  stable,
) {
  const disposition =
    attachment || asset.extension === "svg" ? "attachment" : "inline";
  const reuse = Boolean(keyOverride) || (stable && !attachment);
  // Bucket signing times (thumbnails, and the owner's inline views) so refreshes get the exact same URL and hit browser cache
  const signingDate = reuse
    ? new Date(Math.floor(Date.now() / THUMB_BUCKET_MS) * THUMB_BUCKET_MS)
    : undefined;
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket,
      Key: keyOverride || asset.objectKey,
      ResponseContentType: contentTypeOverride || asset.mimeType,
      ResponseContentDisposition: `${disposition}; filename*=UTF-8''${encodeURIComponent(asset.originalName)}`,
      ...(reuse && { ResponseCacheControl: "private, max-age=900" }),
    }),
    { expiresIn: reuse ? 1800 : 300, ...(signingDate && { signingDate }) },
  );
}

export const getObjectMetadata = (Key) =>
  s3.send(new HeadObjectCommand({ Bucket, Key }));

export const readHead = async (Key) =>
  Buffer.from(
    await (
      await s3.send(new GetObjectCommand({ Bucket, Key, Range: "bytes=0-63" }))
    ).Body.transformToByteArray(),
  );

/** SHA-256 of a stored object, streamed so the whole file is never held in memory. Used for dedup. */
export async function hashObject(Key) {
  const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }));
  const hash = createHash("sha256");
  for await (const chunk of Body) hash.update(chunk);
  return hash.digest("hex");
}

export const copyObject = (from, Key) =>
  s3.send(
    new CopyObjectCommand({ Bucket, Key, CopySource: `${Bucket}/${from}` }),
  );

export const deleteObject = (Key) =>
  s3.send(new DeleteObjectCommand({ Bucket, Key }));

/** Streams an object to disk (used by media processing; nothing is held in memory). */
export async function downloadToFile(Key, path) {
  const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }));
  await pipeline(Body, createWriteStream(path));
}

export async function uploadFromFile(Key, path, ContentType) {
  const { size } = await stat(path);
  await s3.send(
    new PutObjectCommand({
      Bucket,
      Key,
      ContentType,
      ContentLength: size,
      Body: createReadStream(path),
    }),
  );
}

/** Deletes every object whose key starts with Prefix (used for an asset's persisted derivatives). */
export async function deleteByPrefix(Prefix) {
  let ContinuationToken;
  do {
    const page = await s3.send(
      new ListObjectsV2Command({ Bucket, Prefix, ContinuationToken }),
    );
    if (page.Contents?.length)
      await s3.send(
        new DeleteObjectsCommand({
          Bucket,
          Delete: {
            Objects: page.Contents.map(({ Key }) => ({ Key })),
            Quiet: true,
          },
        }),
      );
    ContinuationToken = page.IsTruncated
      ? page.NextContinuationToken
      : undefined;
  } while (ContinuationToken);
}
