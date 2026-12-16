import { s3, Bucket } from './shared.js';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';

export const deleteObject = Key => s3.send(new DeleteObjectCommand({ Bucket, Key }));
