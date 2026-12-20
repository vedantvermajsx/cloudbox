import { JOB_STATUS } from '../../constants/statuses.js';
import { AppError } from '../../errors/AppError.js';
import { PermanentError } from '../../errors/PermanentError.js';
import { processingJobRepository } from '../../repositories/processingJob.repository.js';
import { executeJob } from './executeJob.js';
import { failJob } from './failJob.js';

export async function runJob(jobId) {
  const job = await processingJobRepository.start(jobId, {
    status: JOB_STATUS.RUNNING,
    startedAt: new Date(),
  });
  if (!job) return;

  try {
    await executeJob(job);
  } catch (error) {
    const permanent =
      error instanceof PermanentError
        ? error
        : error instanceof AppError && error.status === 413
          ? new PermanentError(error.message)
          : null;
    if (!permanent) throw error;
    await failJob(job.id, permanent.message);
  }
}
