import { processingJobRepository as jobs } from '../../repositories/processingJob.repository.js';
import { JOB_STATUS } from '../../../../shared/constants/statuses.js';
import { execute } from './execute.js';
import { PermanentError } from '../../errors.js';
import { AppError } from '../../../../shared/errors/AppError.js';
import { failJob } from './failJob.js';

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
