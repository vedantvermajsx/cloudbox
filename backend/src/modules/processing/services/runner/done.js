import { processingJobRepository as jobs } from '../../repositories/processingJob.repository.js';
import { JOB_RETENTION_MS } from '../../presets.js';
import { settleJob } from '../../../quotas/services/quota.service.js';

export const done = async (id, fields, actualBytes = 0, unset = []) => {
  const job = await jobs.closeActive(id, { ...fields, finishedAt: new Date(), purgeAt: new Date(Date.now() + JOB_RETENTION_MS) }, unset);
  if (job) await settleJob(job, actualBytes).catch(e => console.error('Quota settle failed:', e.message));
};
