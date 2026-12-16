import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { quotaRepository } from '../../repositories/quota.repository.js';
import { today } from './today.js';
import { sharingRepository } from '../../../sharing/repositories/sharing.repository.js';
import { STORAGE_BYTES, DAILY_BYTES } from '../../../../shared/constants/limits.js';

/** What the usage page shows. */
export async function usageSummary(userId) {
  const [groups, record, links] = await Promise.all([assetRepository.usageByCategory(userId), quotaRepository.findDaily(userId, today()), sharingRepository.countActive(userId)]);
  return { by: Object.fromEntries(groups.map(g => [g.category, g.bytes])), storedBytes: groups.reduce((s, g) => s + g.bytes, 0), count: groups.reduce((s, g) => s + g.count, 0),
    totalBytes: STORAGE_BYTES, dailyBytes: record?.used || 0, pendingBytes: record?.reserved || 0, dailyLimit: DAILY_BYTES, links };
}
