import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export function deleteObject(key) {
  return s3Client.send(new DeleteObjectCommand({ Bucket: bucketName, Key: key }));
}
