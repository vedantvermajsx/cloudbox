import { s3, Bucket } from './shared.js';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { createHash } from 'node:crypto';

/** SHA-256 of a stored object, streamed so the whole file is never held in memory. Used for dedup. */
export async function hashObject(Key) {
  const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }));
  const hash = createHash('sha256');
  for await (const chunk of Body) hash.update(chunk);
  return hash.digest('hex');
}
