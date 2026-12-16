import { s3, Bucket } from './shared.js';
import { GetObjectCommand } from '@aws-sdk/client-s3';

export const readHead = async Key => Buffer.from(await (await s3.send(new GetObjectCommand({ Bucket, Key, Range: 'bytes=0-63' }))).Body.transformToByteArray());
