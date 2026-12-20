import { CopyObjectCommand } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export function copyObject(sourceKey, destinationKey) {
  return s3Client.send(
    new CopyObjectCommand({
      Bucket: bucketName,
      Key: destinationKey,
      CopySource: `${bucketName}/${sourceKey}`,
    }),
  );
}
