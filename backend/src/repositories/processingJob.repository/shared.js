import { cache, tags } from '../../services/cache.service.js';

export const JOB_CACHE_TTL = 30_000;
export const JOB_GLOBAL_TTL = 10_000;
export const dropJobCache = (userId) => cache.invalidate(tags.userJobs(userId));
