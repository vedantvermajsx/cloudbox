import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { bucketName, s3Client } from '../storage/filebase.adapter/client.js';
import { settingsView } from '../utils/presets.js';

// AWS SigV4 caps X-Amz-Expires at 7 days (604800s); 30 days is rejected by S3/Filebase.
const AVATAR_URL_EXPIRES_S = 7 * 24 * 60 * 60;
const AVATAR_BUCKET_MS = 24 * 60 * 60 * 1000; // daily bucket so the signed URL stays cacheable

export async function avatarSignedUrl(user) {
  const key = user?.avatar?.key;
  if (!key) return undefined;
  const signingDate = new Date(Math.floor(Date.now() / AVATAR_BUCKET_MS) * AVATAR_BUCKET_MS);
  return getSignedUrl(
    s3Client,
    new GetObjectCommand({
      Bucket: bucketName,
      Key: key,
      ResponseContentType: user.avatar.mime || 'image/webp',
      ResponseContentDisposition: 'inline',
      ResponseCacheControl: 'private, max-age=86400',
    }),
    { expiresIn: AVATAR_URL_EXPIRES_S, signingDate },
  );
}

export async function userView(user) {
  if (!user) return null;
  const avatarUrl = await avatarSignedUrl(user);
  return {
    name: user.name,
    email: user.email,
    settings: settingsView(user.settings),
    ...(avatarUrl && { avatarUrl }),
  };
}
