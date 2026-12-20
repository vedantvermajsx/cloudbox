import { ACTIVE_JOB_STATUSES } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { cache, tags } from '../../services/cache.service.js';
import { objectId } from '../../utils/repositoryHelpers.js';
import { JOB_CACHE_TTL, JOB_GLOBAL_TTL } from './shared.js';

export async function reservedBytes({ userId, excludeId } = {}) {
  const match = {
    status: { $in: ACTIVE_JOB_STATUSES },
    ...(userId && { userId }),
    ...(excludeId && { _id: { $ne: objectId(excludeId) } }),
  };
  const cacheOptions = userId
    ? { ttl: JOB_CACHE_TTL, tags: [tags.userJobs(userId)] }
    : { ttl: JOB_GLOBAL_TTL };

  const result = await cache.wrap(`jobs:held:${userId || 'all'}:${excludeId || ''}`, cacheOptions, async () => {
    const rows = await ProcessingJob.aggregate([
      { $match: match },
      { $group: { _id: null, total: { $sum: '$reservedBytes' } } },
    ]);
    return { total: rows[0]?.total || 0 };
  });
  return result.total;
}
