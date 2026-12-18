import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { config } from '../config/env.js';
import { clock } from '../utils/clock.js';

// Read-only view of the API's bucket: this worker only ever streams objects out of it.
const s3 = new S3Client({
  endpoint: config.storage.endpoint,
  region: config.storage.region,
  forcePathStyle: true,
  requestChecksumCalculation: 'WHEN_REQUIRED',
  credentials: {
    accessKeyId: config.storage.accessKey,
    secretAccessKey: config.storage.secretKey,
  },
});

/** Streams one object to a local path (nothing held in memory), mirroring the API's download adapter. */
export async function downloadObjectToFile(Key, path) {
  const t = clock();
  const { Body } = await s3.send(new GetObjectCommand({ Bucket: config.storage.bucket, Key }));
  await pipeline(Body, createWriteStream(path));
  console.log(`[tag] s3-get ${t.elapsed()}ms ${Key}`);
}
