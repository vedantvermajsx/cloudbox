import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { UPLOAD_TTL } from '../../constants/limits.js';
import { bucketName, s3Client } from './client.js';

export function generateUploadUrl(key, contentLength) {
  return getSignedUrl(
    s3Client,
    new PutObjectCommand({ Bucket: bucketName, Key: key, ContentLength: contentLength }),
    { expiresIn: UPLOAD_TTL },
  );
}
