import { PutObjectCommand } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export function uploadBuffer(key, buffer, contentType) {
  return s3Client.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    }),
  );
}
