import { THUMB_BUCKET_MS, s3, Bucket } from './shared.js';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GetObjectCommand } from '@aws-sdk/client-s3';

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
