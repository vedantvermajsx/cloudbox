import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3, Bucket } from './shared.js';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { UPLOAD_TTL } from '../../../../shared/constants/limits.js';

export const generateUploadUrl = (Key, ContentLength) => getSignedUrl(s3, new PutObjectCommand({ Bucket, Key, ContentLength }), { expiresIn: UPLOAD_TTL });
