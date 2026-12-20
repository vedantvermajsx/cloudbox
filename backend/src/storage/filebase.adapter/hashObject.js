import { createHash } from 'node:crypto';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export async function hashObject(key) {
  const { Body } = await s3Client.send(new GetObjectCommand({ Bucket: bucketName, Key: key }));
  const hash = createHash('sha256');
  for await (const chunk of Body) hash.update(chunk);
  return hash.digest('hex');
}
