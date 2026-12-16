import { quotaRepository } from '../../repositories/quota.repository.js';

export const settleJob = (job, actualBytes = 0) => (
  job?.reservedBytes && job.day
    ? quotaRepository.adjust(job.userId, job.day, { reserved: -job.reservedBytes, used: actualBytes })
    : Promise.resolve()
);
