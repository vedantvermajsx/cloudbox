import { quotaRepository } from '../../repositories/quota.repository.js';

export function settleJob(job, actualBytes = 0) {
  if (!job?.reservedBytes || !job.day) return Promise.resolve();
  return quotaRepository.adjust(job.userId, job.day, {
    reserved: -job.reservedBytes,
    used: actualBytes,
  });
}
