import ProcessingJob from '../../models/ProcessingJob.js';
import { cache, tags } from '../../services/cache.service.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { JOB_CACHE_TTL } from './shared.js';

export function listRecent(userId, limit = 50) {
  return cache.wrap(
    `jobs:list:${userId}:${limit}`,
    { ttl: JOB_CACHE_TTL, tags: [tags.userJobs(userId)] },
    async () => plain(await ProcessingJob.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean()),
  );
}
