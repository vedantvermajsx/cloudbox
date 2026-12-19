import { mkdir, mkdtemp, stat, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { processingJobRepository as jobs } from '../repositories/processingJob.repository.js';
import { JOB_RETENTION_MS, WORK_DIR, outputExtension, MAX_OUTPUT_BYTES, variantLabel, supports, AUTO_IMAGE_VARIANTS } from '../utils/presets.js';
import { settleJob, ensureStorage } from './quota.service.js';
import { JOB_STATUS } from '../constants/statuses.js';
import { assetRepository } from '../repositories/asset.repository.js';
import { PermanentError } from '../errors/PermanentError.js';
import * as storage from '../storage/filebase.adapter.js';
import { resizeImage, generateImageVariants } from '../processors/image.processor.js';
import { transcodeVideo, extractVideoFrame } from '../processors/video.processor.js';
import { typeOf } from '../constants/fileTypes.js';
import { AppError } from '../errors/AppError.js';
import { queueUpload } from '../queue/uploadVariant.job.js';

const done = async (id, fields, actualBytes = 0, unset = []) => {
  const job = await jobs.closeActive(id, { ...fields, finishedAt: new Date(), purgeAt: new Date(Date.now() + JOB_RETENTION_MS) }, unset);
  if (job) await settleJob(job, actualBytes).catch(e => console.error('Quota settle failed:', e.message));
};

export const finishJob = (id, actualBytes = 0) => done(id, { status: JOB_STATUS.DONE, progress: 100 }, actualBytes, ['error']);

export const failJob = (id, error) => done(id, { status: JOB_STATUS.FAILED, error }, 0);

async function execute(job) {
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

/** Queue handler. Permanent problems end the job; anything else throws so the queue retries. */
export async function runJob(jobId) {
  const job = await jobs.start(jobId, { status: JOB_STATUS.RUNNING, startedAt: new Date() });
  if (!job) return;
  try {
    await execute(job);
  } catch (e) {
    const permanent = e instanceof PermanentError ? e : e instanceof AppError && e.status === 413 ? new PermanentError(e.message) : null;
    if (!permanent) throw e;
    await failJob(job.id, permanent.message);
  }
}

const variantKey = (ownerId, assetId, name, ext) => `users/${ownerId}/variants/${assetId}-${name}.${ext}`;

/**
 * Builds the automatic micro (64x64) and thumb (320px) variants for an uploaded image or video — the only work
 * done eagerly. Every other size (the ones picked in Settings and the manual conversions) is produced on demand
 * by the conversion workers, so the list/grid thumbnails appear without waiting for the heavier sizes.
 *
 * Each output is handed to the upload queue (which stores it in the bucket) and then to the index queue (which
 * records the URL on the file document).
 */
export async function runVariants(assetId) {
  const source = await assetRepository.findReadyById(assetId);
  if (!source || !['image', 'video'].includes(source.category) || !supports(source.category, source.extension)) return;
  if (source.variants?.micro && source.variants?.thumb) return; // already recorded (e.g. a duplicate queue entry)

  const isVideo = source.category === 'video';
  const ext = isVideo ? 'jpg' : source.extension;
  const mime = isVideo ? 'image/jpeg' : source.mimeType;

  await mkdir(WORK_DIR, { recursive: true });
  const dir = await mkdtemp(join(WORK_DIR, 'variants-'));
  const input = join(dir, 'input');
  try {
    await storage.downloadToFile(source.objectKey, input);

    // for a video the two sizes come from one extracted frame
    const frameSource = isVideo ? join(dir, 'frame.jpg') : input;
    if (isVideo) await extractVideoFrame(input, frameSource, source.extension);
    const paths = Object.fromEntries(Object.keys(AUTO_IMAGE_VARIANTS).map(n => [n, join(dir, `${n}.${ext}`)]));

    await generateImageVariants(frameSource, paths, { ext, sizes: AUTO_IMAGE_VARIANTS });

    // the download (and the extracted frame) are no longer needed; the queue removes each output once stored
    await rm(input, { force: true });
    if (isVideo) await rm(frameSource, { force: true });

    for (const n of Object.keys(AUTO_IMAGE_VARIANTS)) {
      const { size } = await stat(paths[n]);
      if (!size) throw new Error('Empty output');
      const objectKey = variantKey(source.ownerId, source.id, n, ext);
      queueUpload({ objectKey, path: paths[n], mime,
        index: { ownerId: source.ownerId, assetId: String(source._id), kind: n, label: n, objectKey, size, mime } });
    }
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    if (e instanceof PermanentError) return; // e.g. animated image or unreadable bytes
    throw e;
  }
}
