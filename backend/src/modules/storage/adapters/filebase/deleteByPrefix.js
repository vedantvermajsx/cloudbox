import { s3, Bucket } from './shared.js';
import { ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';

/** Deletes every object whose key starts with Prefix (used for an asset's persisted derivatives). */
export async function deleteByPrefix(Prefix) {
  let ContinuationToken;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix, ContinuationToken }));
    if (page.Contents?.length) await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: page.Contents.map(({ Key }) => ({ Key })), Quiet: true } }));
    ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (ContinuationToken);
}
