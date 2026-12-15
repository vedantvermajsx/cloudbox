import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { invalidate } from '../../cache/cache.service.js';
import Asset from '../../assets/models/Asset.js';
import ProcessingJob from '../models/ProcessingJob.js';
import * as storage from '../../storage/adapters/filebase.adapter.js';
import { ensureStorage, settleJob } from '../../quotas/services/quota.service.js';
import { typeOf } from '../../../shared/constants/fileTypes.js';
import { ACTIVE_JOB_STATUSES, JOB_STATUS } from '../../../shared/constants/statuses.js';
import { AppError } from '../../../shared/errors/AppError.js';
import { PermanentError } from '../errors.js';
import { AUTO_IMAGE_VARIANTS, JOB_RETENTION_MS, MAX_OUTPUT_BYTES, WORK_DIR, outputExtension, supports, variantLabel } from '../presets.js';
import { generateImageVariants, resizeImage } from '../processors/image/image.processor.js';
import { transcodeVideo, extractVideoFrame } from '../processors/video/video.processor.js';

const done = async (id, fields, actualBytes = 0) => {
  const job = await ProcessingJob.findOneAndUpdate({ _id: id, status: { $in: ACTIVE_JOB_STATUSES } },
    { ...fields, finishedAt: new Date(), purgeAt: new Date(Date.now() + JOB_RETENTION_MS) });
  if (job) await settleJob(job, actualBytes).catch(e => console.error('Quota settle failed:', e.message));
  if (job) invalidate(job.userId);
};
export const finishJob = (id, actualBytes = 0) => done(id, { status: JOB_STATUS.DONE, progress: 100, $unset: { error: 1 } }, actualBytes);
export const failJob = (id, error) => done(id, { status: JOB_STATUS.FAILED, error }, 0);

/** Queue handler. Permanent problems end the job; anything else throws so the queue retries. */
export async function runJob(jobId) {
  const job = await ProcessingJob.findOneAndUpdate({ _id: jobId, status: { $in: ACTIVE_JOB_STATUSES } },
    { status: JOB_STATUS.RUNNING, startedAt: new Date(), $inc: { attempts: 1 } }, { new: true });
  if (!job) return;
  try {
    await execute(job);
  } catch (e) {
    const permanent = e instanceof PermanentError ? e : e instanceof AppError && e.status === 413 ? new PermanentError(e.message) : null;
    if (!permanent) throw e;
    await failJob(job.id, permanent.message);
  }
}

async function execute(job) {
  // a retry after a crash between saving the file and finishing the job
  if (await Asset.exists({ _id: job.outputAssetId })) return void await finishJob(job.id);
  const source = await Asset.findOne({ _id: job.assetId, ownerId: job.userId, status: 'ready' });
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
        ProcessingJob.updateOne({ _id: job.id }, { progress: pct }).catch(() => {});
      };
      await transcodeVideo(input, output, { ext: source.extension, target: job.resolution, maxBytes: Math.min(MAX_OUTPUT_BYTES, Math.max(source.size, 20 * 1024 ** 2)), onProgress });
    }
    const { size } = await stat(output);
    if (!size) throw new Error('Empty output');
    await ensureStorage(job.userId, size, { excludeJobId: job._id }); // converted copies count against the same quotas as uploads

    const [category, mimeType] = typeOf(job.outputName);
    await storage.uploadFromFile(objectKey, output, mimeType);
    uploaded = true;
    const meta = await storage.getObjectMetadata(objectKey);
    if (meta.ContentLength !== size) throw new Error('Stored size does not match');
    await Asset.create({ _id: job.outputAssetId, ownerId: job.userId, originalName: job.outputName, objectKey, mimeType, category, extension: outExt,
      size, checksum: meta.ETag, sourceId: String(source._id), variant: variantLabel(job.category, job.resolution) });
    await finishJob(job.id, size);
  } catch (e) {
    if (uploaded && !(await Asset.exists({ _id: job.outputAssetId }))) await storage.deleteObject(objectKey).catch(err => console.error(err.message));
    throw e;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Generates automatic micro (64x64) and thumbnail (320px) variants for uploaded images and videos. */
export async function runVariants(assetId) {
  const source = await Asset.findOne({ _id: assetId, status: 'ready' });
  if (!source || !['image', 'video'].includes(source.category) || !supports(source.category, source.extension) || source.variants?.micro) return;

  await mkdir(WORK_DIR, { recursive: true });
  const dir = await mkdtemp(join(WORK_DIR, 'variants-'));
  const input = join(dir, 'input');
  const isVideo = source.category === 'video';
  const outExt = isVideo ? 'jpg' : source.extension;
  const outMime = isVideo ? 'image/jpeg' : source.mimeType;
  const names = Object.keys(AUTO_IMAGE_VARIANTS);
  const outputs = Object.fromEntries(names.map(n => [n, join(dir, `${n}.${outExt}`)]));
  const keys = Object.fromEntries(names.map(n => [n, `users/${source.ownerId}/variants/${source._id}-${n}.${outExt}`]));
  const uploaded = [];
  try {
    await storage.downloadToFile(source.objectKey, input);
    const frameSource = isVideo ? join(dir, 'frame.jpg') : input;
    if (isVideo) await extractVideoFrame(input, frameSource, source.extension);
    await generateImageVariants(frameSource, outputs, { ext: outExt, sizes: AUTO_IMAGE_VARIANTS });
    for (const n of names) {
      await storage.uploadFromFile(keys[n], outputs[n], outMime);
      uploaded.push(keys[n]);
    }
    const updated = await Asset.updateOne({ _id: source._id, status: 'ready' }, { variants: keys });
    invalidate(source.ownerId);
    if (!updated.matchedCount) {
      await Promise.allSettled(uploaded.map(k => storage.deleteObject(k)));
    }
  } catch (e) {
    await Promise.allSettled(uploaded.map(k => storage.deleteObject(k)));
    if (e instanceof PermanentError) return; // e.g., animated image or unreadable bytes
    throw e;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
