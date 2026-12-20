import { S3Client } from '@aws-sdk/client-s3';
import { env } from '../../config/env.js';

export const s3Client = new S3Client({
  endpoint: env.FILEBASE_ENDPOINT || 'https://s3.filebase.io',
  region: env.FILEBASE_REGION || 'auto',
  forcePathStyle: true,
  requestChecksumCalculation: 'WHEN_REQUIRED',
  credentials: {
    accessKeyId: env.FILEBASE_ACCESS_KEY,
    secretAccessKey: env.FILEBASE_SECRET_KEY,
  },
});

export const bucketName = env.FILEBASE_BUCKET;
export const THUMB_BUCKET_MS = 15 * 60_000;
