import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export async function uploadFromFile(key, filePath, contentType) {
  const { size } = await stat(filePath);
  await s3Client.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      ContentType: contentType,
      ContentLength: size,
      Body: createReadStream(filePath),
    }),
  );
}
