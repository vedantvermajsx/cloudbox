import { DAILY_BYTES, STORAGE_BYTES } from '../../constants/limits.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { quotaRepository } from '../../repositories/quota.repository.js';
import { sharingRepository } from '../../repositories/sharing.repository.js';
import { today } from './today.js';

export async function usageSummary(userId) {
  const [groups, record, links] = await Promise.all([
    assetRepository.usageByCategory(userId),
    quotaRepository.findDaily(userId, today()),
    sharingRepository.countActive(userId),
  ]);

  return {
    by: Object.fromEntries(groups.map((group) => [group.category, group.bytes])),
    storedBytes: groups.reduce((total, group) => total + group.bytes, 0),
    count: groups.reduce((total, group) => total + group.count, 0),
    totalBytes: STORAGE_BYTES,
    dailyBytes: record?.used || 0,
    pendingBytes: record?.reserved || 0,
    dailyLimit: DAILY_BYTES,
    links,
  };
}
