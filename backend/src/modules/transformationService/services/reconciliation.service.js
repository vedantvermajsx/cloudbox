import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { processingJobRepository as jobs } from '../repositories/processingJob.repository.js';
import { queueProcessing, queueVariants, processQueue } from '../../queue/jobs/processAsset.job.js';
import { assetRepository } from '../../assets/repositories/asset.repository.js';
import { failJob } from './runner.service.js';
import { JOB_STATUS } from '../../../shared/constants/statuses.js';
import { JOB_MAX_ATTEMPTS, WORK_DIR, supports } from '../presets.js';

/** Run once at startup: clear leftover temp files and re-queue jobs the previous process never finished. */
export async function reconcileProcessing() {
  await mkdir(WORK_DIR, { recursive: true });
  for (const name of await readdir(WORK_DIR)) await rm(join(WORK_DIR, name), { recursive: true, force: true });
  for (const job of await jobs.findActiveOldest(50)) {
    if (job.attempts >= JOB_MAX_ATTEMPTS) { await failJob(job.id, 'Conversion was interrupted. Please try again.'); continue; }
    await jobs.requeue(job.userId, job.id, { status: JOB_STATUS.QUEUED, progress: 0 });
    try { queueProcessing(job.id); } catch { await failJob(job.id, 'The server is busy'); }
  }
}

/**
 * Run once at startup: re-queue micro/thumb generation for files whose variant job was lost to a restart.
 * The variant queue is memory-only, so without this a file interrupted mid-generation never gets thumbnails.
 */
export async function reconcileVariants() {
  for (const a of await assetRepository.findMissingVariants()) {
    if (!supports(a.category, a.extension)) continue;
    const id = String(a._id);
    try { queueVariants(id); }
    catch { await processQueue.onIdle(); queueVariants(id); } // queue full: wait, then add
  }
}
