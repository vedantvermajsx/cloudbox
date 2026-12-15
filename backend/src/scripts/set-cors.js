// Run once from the project root: node src/scripts/set-cors.js
// Note: this replaces any CORS rules already on the bucket.
import { S3Client, PutBucketCorsCommand, GetBucketCorsCommand } from '@aws-sdk/client-s3';
import { env } from '../config/env.js';

const s3 = new S3Client({
  endpoint: env.FILEBASE_ENDPOINT || 'https://s3.filebase.io',
  region: env.FILEBASE_REGION || 'auto',
  forcePathStyle: true,
  credentials: { accessKeyId: env.FILEBASE_ACCESS_KEY, secretAccessKey: env.FILEBASE_SECRET_KEY },
});
const Bucket = env.FILEBASE_BUCKET;

await s3.send(new PutBucketCorsCommand({ Bucket, CORSConfiguration: { CORSRules: [{
  AllowedOrigins: [env.CLIENT_URL],
  AllowedMethods: ['GET', 'HEAD', 'PUT'],
  AllowedHeaders: ['*'],
  ExposeHeaders: ['ETag'],
  MaxAgeSeconds: 3000,
}] } }));

console.log((await s3.send(new GetBucketCorsCommand({ Bucket }))).CORSRules);
