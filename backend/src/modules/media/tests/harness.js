// Test helper: the real media router behind helmet + the real error handler, with S3 and the repositories replaced.
import { Readable } from 'node:stream';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

Object.assign(process.env, {
  NODE_ENV: 'test', MONGODB_URI: 'mongodb://127.0.0.1/none', JWT_ACCESS_SECRET: 'a'.repeat(40), JWT_REFRESH_SECRET: 'b'.repeat(40),
  FILEBASE_ACCESS_KEY: 'test', FILEBASE_SECRET_KEY: 'test', FILEBASE_BUCKET: 'bucket',
  MEDIA_CACHE_DIR: mkdtempSync(join(tmpdir(), 'media-test-cache-')), MEDIA_VIDEO_WAIT_MS: '15000',
});

const { default: express } = await import('express');
const { default: helmet } = await import('helmet');
const { default: media } = await import('../routes/media.routes.js');
const { errorHandler } = await import('../../../shared/errors/errorHandler.js');
const { assetRepository } = await import('../../assets/repositories/asset.repository.js');
const { sharingRepository } = await import('../../sharing/repositories/sharing.repository.js');
const { s3 } = await import('../../storage/adapters/filebase/shared.js');
const { sha } = await import('../../auth/services/auth.service.js');

/** objects: { objectKey: Buffer }. assets: [{ publicId, ...asset }]. links: { token: assetId }. */
export async function startServer({ objects, assets, links = {} }) {
  const stats = { downloads: 0 };
  s3.send = async cmd => {
    const buf = objects[cmd.input.Key];
    if (!buf) throw Object.assign(new Error('NoSuchKey'), { name: 'NoSuchKey' });
    stats.downloads++;
    return { Body: Readable.from([buf]) };
  };
  assetRepository.findPublicByPublicId = async id => assets.find(a => a.publicId === id && a.visibility === 'public') ?? null;
  assetRepository.findReadyById = async id => assets.find(a => a._id === id) ?? null;
  const live = new Map(Object.entries(links));
  sharingRepository.findActiveByTokenHash = async hash => { for (const [t, assetId] of live) if (sha(t) === hash) return { assetId, ownerId: 'u1' }; return null; };

  const app = express();
  app.use(helmet());
  app.use('/api/media', media);
  app.use((req, res) => res.status(404).json({ message: 'Not found' }));
  app.use(errorHandler);
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  return { base: `http://127.0.0.1:${server.address().port}/api/media`, stats, revokeLink: t => live.delete(t), close: () => server.close() };
}
