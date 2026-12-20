import { HeadObjectCommand } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export function getObjectMetadata(key) {
  return s3Client.send(new HeadObjectCommand({ Bucket: bucketName, Key: key }));
}
