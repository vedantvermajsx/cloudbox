import { createReadStream, createWriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, CopyObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../../config/env.js';
import { UPLOAD_TTL } from '../../../shared/constants/limits.js';
const s3 = new S3Client({ endpoint: env.FILEBASE_ENDPOINT || 'https://s3.filebase.io', region: env.FILEBASE_REGION || 'auto', forcePathStyle: true,
  requestChecksumCalculation: 'WHEN_REQUIRED', credentials: { accessKeyId: env.FILEBASE_ACCESS_KEY, secretAccessKey: env.FILEBASE_SECRET_KEY } });
const Bucket = env.FILEBASE_BUCKET;
export const generateUploadUrl = (Key, ContentLength) => getSignedUrl(s3, new PutObjectCommand({ Bucket, Key, ContentLength }), { expiresIn: UPLOAD_TTL });
const THUMB_BUCKET_MS = 15 * 60_000;
export function generateDownloadUrl(asset, attachment, keyOverride, contentTypeOverride, stable) {
  const disposition = attachment || asset.extension === 'svg' ? 'attachment' : 'inline';
  const reuse = Boolean(keyOverride) || (stable && !attachment);
  // Bucket signing times (thumbnails, and the owner's inline views) so refreshes get the exact same URL and hit browser cache
  const signingDate = reuse ? new Date(Math.floor(Date.now() / THUMB_BUCKET_MS) * THUMB_BUCKET_MS) : undefined;
  return getSignedUrl(s3, new GetObjectCommand({
    Bucket,
    Key: keyOverride || asset.objectKey,
    ResponseContentType: contentTypeOverride || asset.mimeType,
    ResponseContentDisposition: `${disposition}; filename*=UTF-8''${encodeURIComponent(asset.originalName)}`,
    ...(reuse && { ResponseCacheControl: 'private, max-age=900' }),
  }), { expiresIn: reuse ? 1800 : 300, ...(signingDate && { signingDate }) });
}
export const getObjectMetadata = Key => s3.send(new HeadObjectCommand({ Bucket, Key }));
export const readHead = async Key => Buffer.from(await (await s3.send(new GetObjectCommand({ Bucket, Key, Range: 'bytes=0-63' }))).Body.transformToByteArray());
export const copyObject = (from, Key) => s3.send(new CopyObjectCommand({ Bucket, Key, CopySource: `${Bucket}/${from}` }));
export const deleteObject = Key => s3.send(new DeleteObjectCommand({ Bucket, Key }));
/** Streams an object to disk (used by media processing; nothing is held in memory). */
export async function downloadToFile(Key, path) {
  const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }));
  await pipeline(Body, createWriteStream(path));
}
export async function uploadFromFile(Key, path, ContentType) {
  const { size } = await stat(path);
  await s3.send(new PutObjectCommand({ Bucket, Key, ContentType, ContentLength: size, Body: createReadStream(path) }));
}
