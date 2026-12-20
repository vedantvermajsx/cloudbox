import { processingJobRepository } from '../../repositories/processingJob.repository.js';
import { JOB_RETENTION_MS } from '../../utils/presets.js';
import { settleJob } from '../quota.service.js';

export async function closeJob(id, fields, actualBytes = 0, unset = []) {
  const job = await processingJobRepository.closeActive(
    id,
    { ...fields, finishedAt: new Date(), purgeAt: new Date(Date.now() + JOB_RETENTION_MS) },
    unset,
  );
  if (job) {
    await settleJob(job, actualBytes).catch((error) => {
      console.error('Quota settle failed:', error.message);
    });
  }
}
