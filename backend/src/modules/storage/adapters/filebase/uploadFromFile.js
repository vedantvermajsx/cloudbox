import { stat } from 'node:fs/promises';
import { s3, Bucket } from './shared.js';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { createReadStream } from 'node:fs';

export async function uploadFromFile(Key, path, ContentType) {
  const { size } = await stat(path);
  await s3.send(new PutObjectCommand({ Bucket, Key, ContentType, ContentLength: size, Body: createReadStream(path) }));
}
