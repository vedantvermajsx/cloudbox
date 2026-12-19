import { assetRepository } from '../repositories/asset.repository.js';
import { uploadRepository } from '../repositories/upload.repository.js';
import { processingJobRepository } from '../repositories/processingJob.repository.js';
import { STORAGE_BYTES, GLOBAL_STORAGE_BYTES, DAILY_BYTES } from '../constants/limits.js';
import { fail } from '../errors/AppError.js';
import { quotaRepository } from '../repositories/quota.repository.js';
import { sharingRepository } from '../repositories/sharing.repository.js';

export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Total-storage checks only (per user and global). Used by uploads and by converted copies. */
export async function ensureStorage(userId, size, { excludeJobId } = {}) {
  const [userStored, userHeld, userJobHeld, globalStored, globalHeld, globalJobHeld] = await Promise.all([
    assetRepository.totalSize(userId),
    uploadRepository.heldBytes(userId),
    processingJobRepository.reservedBytes({ userId, excludeId: excludeJobId }),
    assetRepository.totalSize(),
    uploadRepository.heldBytes(),
    processingJobRepository.reservedBytes({ excludeId: excludeJobId }),
  ]);
  if (userStored + userHeld + userJobHeld + size > STORAGE_BYTES) fail(413, 'Storage is full');
  if (globalStored + globalHeld + globalJobHeld + size > GLOBAL_STORAGE_BYTES) fail(413, 'Service storage limit reached. Try again later.');
}

export async function reserve(userId, size) {
  await ensureStorage(userId, size);
  const day = today();
  if (!await quotaRepository.reserveWithin(userId, day, size, DAILY_BYTES)) fail(413, 'Daily upload limit of 100 MB reached');
  return day;
}

export const settle = (r, used) => quotaRepository.adjust(r.userId, r.day, { reserved: -r.size, used: used ? r.size : 0 });

export const settleJob = (job, actualBytes = 0) => (
  job?.reservedBytes && job.day
    ? quotaRepository.adjust(job.userId, job.day, { reserved: -job.reservedBytes, used: actualBytes })
    : Promise.resolve()
);

/** What the usage page shows. */
export async function usageSummary(userId) {
  const [groups, record, links] = await Promise.all([assetRepository.usageByCategory(userId), quotaRepository.findDaily(userId, today()), sharingRepository.countActive(userId)]);
  return { by: Object.fromEntries(groups.map(g => [g.category, g.bytes])), storedBytes: groups.reduce((s, g) => s + g.bytes, 0), count: groups.reduce((s, g) => s + g.count, 0),
    totalBytes: STORAGE_BYTES, dailyBytes: record?.used || 0, pendingBytes: record?.reserved || 0, dailyLimit: DAILY_BYTES, links };
}
