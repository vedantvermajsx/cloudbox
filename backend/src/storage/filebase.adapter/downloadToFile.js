import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export async function downloadToFile(key, filePath) {
  const { Body } = await s3Client.send(new GetObjectCommand({ Bucket: bucketName, Key: key }));
  await pipeline(Body, createWriteStream(filePath));
}
