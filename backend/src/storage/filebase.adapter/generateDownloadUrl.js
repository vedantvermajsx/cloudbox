import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { bucketName, s3Client, THUMB_BUCKET_MS } from './client.js';

export function generateDownloadUrl(asset, attachment, keyOverride, contentTypeOverride, stable) {
  const disposition = attachment || asset.extension === 'svg' ? 'attachment' : 'inline';
  const shouldReuse = Boolean(keyOverride) || (stable && !attachment);
  const signingDate = shouldReuse
    ? new Date(Math.floor(Date.now() / THUMB_BUCKET_MS) * THUMB_BUCKET_MS)
    : undefined;

  return getSignedUrl(
    s3Client,
    new GetObjectCommand({
      Bucket: bucketName,
      Key: keyOverride || asset.objectKey,
      ResponseContentType: contentTypeOverride || asset.mimeType,
      ResponseContentDisposition: `${disposition}; filename*=UTF-8''${encodeURIComponent(asset.originalName)}`,
      ...(shouldReuse && { ResponseCacheControl: 'private, max-age=900' }),
    }),
    { expiresIn: shouldReuse ? 1800 : 300, ...(signingDate && { signingDate }) },
  );
}
