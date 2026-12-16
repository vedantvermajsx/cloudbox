import { s3, Bucket } from './shared.js';
import { CopyObjectCommand } from '@aws-sdk/client-s3';

export const copyObject = (from, Key) => s3.send(new CopyObjectCommand({ Bucket, Key, CopySource: `${Bucket}/${from}` }));
