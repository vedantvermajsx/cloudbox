import { s3, Bucket } from './shared.js';
import { HeadObjectCommand } from '@aws-sdk/client-s3';

export const getObjectMetadata = Key => s3.send(new HeadObjectCommand({ Bucket, Key }));
