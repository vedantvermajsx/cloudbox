import { ACTIVE_JOB_STATUSES } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { cache, tags } from '../../services/cache.service.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { JOB_CACHE_TTL } from './shared.js';

export function listActive(userId, limit = 50) {
  return cache.wrap(
    `jobs:active:${userId}:${limit}`,
    { ttl: JOB_CACHE_TTL, tags: [tags.userJobs(userId)] },
    async () =>
      plain(
        await ProcessingJob.find({
          userId,
          status: { $in: ACTIVE_JOB_STATUSES },
        })
          .sort({ createdAt: -1 })
          .limit(limit)
          .lean(),
      ),
  );
}
