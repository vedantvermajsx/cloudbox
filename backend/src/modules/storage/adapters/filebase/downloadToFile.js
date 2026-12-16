import { s3, Bucket } from './shared.js';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';

/** Streams an object to disk (used by media processing; nothing is held in memory). */
export async function downloadToFile(Key, path) {
  const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }));
  await pipeline(Body, createWriteStream(path));
}
