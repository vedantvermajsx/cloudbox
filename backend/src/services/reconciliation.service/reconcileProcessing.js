import { mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { JOB_STATUS } from '../../constants/statuses.js';
import { queueProcessing } from '../../queue/processAsset.job.js';
import { processingJobRepository } from '../../repositories/processingJob.repository.js';
import { JOB_MAX_ATTEMPTS, WORK_DIR } from '../../utils/presets.js';
import { failJob } from '../runner.service.js';

export async function reconcileProcessing() {
  await mkdir(WORK_DIR, { recursive: true });
  for (const name of await readdir(WORK_DIR)) {
    await rm(join(WORK_DIR, name), { recursive: true, force: true });
  }

  for (const job of await processingJobRepository.findActiveOldest(50)) {
    if (job.attempts >= JOB_MAX_ATTEMPTS) {
      await failJob(job.id, 'Conversion was interrupted. Please try again.');
      continue;
    }
    await processingJobRepository.requeue(job.userId, job.id, { status: JOB_STATUS.QUEUED, progress: 0 });
    try {
      queueProcessing(job.id);
    } catch {
      await failJob(job.id, 'The server is busy');
    }
  }
}
