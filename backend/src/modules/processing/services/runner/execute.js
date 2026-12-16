import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { finishJob } from './finishJob.js';
import { PermanentError } from '../../errors.js';
import { mkdir, mkdtemp, stat, rm } from 'node:fs/promises';
import { WORK_DIR, outputExtension, MAX_OUTPUT_BYTES, variantLabel } from '../../presets.js';
import { join } from 'node:path';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { resizeImage } from '../../processors/image/image.processor.js';
import { processingJobRepository as jobs } from '../../repositories/processingJob.repository.js';
import { transcodeVideo } from '../../processors/video/video.processor.js';
import { ensureStorage } from '../../../quotas/services/quota.service.js';
import { typeOf } from '../../../../shared/constants/fileTypes.js';

export async function execute(job) {
  // a retry after a crash between saving the file and finishing the job
  if (await assetRepository.exists(job.outputAssetId)) return void await finishJob(job.id);
  const source = await assetRepository.findOwnedReady(job.userId, job.assetId);
  if (!source) throw new PermanentError('The original file no longer exists');

  await mkdir(WORK_DIR, { recursive: true });
  const dir = await mkdtemp(join(WORK_DIR, 'job-'));
  const outExt = outputExtension(job.category, source.extension);
  const input = join(dir, 'input'), output = join(dir, `output.${outExt}`);
  const objectKey = `users/${job.userId}/assets/${job.outputAssetId}`;
  let uploaded = false;
  try {
    await storage.downloadToFile(source.objectKey, input);
    if (job.category === 'image') await resizeImage(input, output, { longestSide: job.resolution, ext: source.extension });
    else {
      let last = 0;
      const onProgress = pct => {
        if (Date.now() - last < 3000) return;
        last = Date.now();
        jobs.setProgress(job.userId, job.id, pct).catch(() => {});
      };
      await transcodeVideo(input, output, { ext: source.extension, target: job.resolution, maxBytes: Math.min(MAX_OUTPUT_BYTES, Math.max(source.size, 20 * 1024 ** 2)), onProgress });
    }
    const { size } = await stat(output);
    if (!size) throw new Error('Empty output');
    await ensureStorage(job.userId, size, { excludeJobId: job.id }); // converted copies count against the same quotas as uploads

    const [category, mimeType] = typeOf(job.outputName);
    await storage.uploadFromFile(objectKey, output, mimeType);
    uploaded = true;
    const meta = await storage.getObjectMetadata(objectKey);
    if (meta.ContentLength !== size) throw new Error('Stored size does not match');
    await assetRepository.create({ _id: job.outputAssetId, ownerId: job.userId, originalName: job.outputName, objectKey, mimeType, category, extension: outExt,
      size, checksum: meta.ETag, sourceId: String(source._id), variant: variantLabel(job.category, job.resolution) });
    await finishJob(job.id, size);
  } catch (e) {
    if (uploaded && !(await assetRepository.exists(job.outputAssetId))) await storage.deleteObject(objectKey).catch(err => console.error(err.message));
    throw e;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
