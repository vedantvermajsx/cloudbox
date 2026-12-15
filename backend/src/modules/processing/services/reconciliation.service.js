import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import ProcessingJob from '../models/ProcessingJob.js';
import { queueProcessing } from '../../queue/jobs/processAsset.job.js';
import { failJob } from './runner.service.js';
import { ACTIVE_JOB_STATUSES, JOB_STATUS } from '../../../shared/constants/statuses.js';
import { JOB_MAX_ATTEMPTS, WORK_DIR } from '../presets.js';

/** Run once at startup: clear leftover temp files and re-queue jobs the previous process never finished. */
export async function reconcileProcessing() {
  await mkdir(WORK_DIR, { recursive: true });
  for (const name of await readdir(WORK_DIR)) await rm(join(WORK_DIR, name), { recursive: true, force: true });
  for (const job of await ProcessingJob.find({ status: { $in: ACTIVE_JOB_STATUSES } }).sort({ createdAt: 1 }).limit(50)) {
    if (job.attempts >= JOB_MAX_ATTEMPTS) { await failJob(job.id, 'Conversion was interrupted. Please try again.'); continue; }
    await job.updateOne({ status: JOB_STATUS.QUEUED, progress: 0 });
    try { queueProcessing(job.id); } catch { await failJob(job.id, 'The server is busy'); }
  }
}
