import { cache, tags } from '../../../cache/cache.service.js';
import { TTL } from './shared.js';
import { plain } from '../../../../shared/repository/helpers.js';
import ProcessingJob from '../../models/ProcessingJob.js';

/** The most recent jobs, newest first. Cached. */
export const listRecent = (userId, limit = 50) => cache.wrap(`jobs:list:${userId}:${limit}`, { ttl: TTL, tags: [tags.userJobs(userId)] },
    async () => plain(await ProcessingJob.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean()));
