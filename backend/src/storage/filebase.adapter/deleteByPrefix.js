import { DeleteObjectsCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { bucketName, s3Client } from './client.js';

export async function deleteByPrefix(prefix) {
  let continuationToken;
  do {
    const page = await s3Client.send(
      new ListObjectsV2Command({ Bucket: bucketName, Prefix: prefix, ContinuationToken: continuationToken }),
    );
    if (page.Contents?.length) {
      await s3Client.send(
        new DeleteObjectsCommand({
          Bucket: bucketName,
          Delete: {
            Objects: page.Contents.map(({ Key }) => ({ Key })),
            Quiet: true,
          },
        }),
      );
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (continuationToken);
}
