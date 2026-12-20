import { GetObjectCommand } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export async function inspectObject(key) {
  const response = await s3Client.send(
    new GetObjectCommand({ Bucket: bucketName, Key: key, Range: 'bytes=0-63' }),
  );
  return {
    head: Buffer.from(await response.Body.transformToByteArray()),
    size: Number(response.ContentRange?.split('/')[1]),
  };
}
