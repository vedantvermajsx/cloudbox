import { ACTIVE_JOB_STATUSES } from '../../../../shared/constants/statuses.js';
import { objectId } from '../../../../shared/repository/helpers.js';
import { cache, tags } from '../../../cache/cache.service.js';
import { TTL, GLOBAL_TTL } from './shared.js';
import ProcessingJob from '../../models/ProcessingJob.js';

/** Bytes held by unfinished jobs: one user (exact) or everyone (may be up to 10 s old). */
export async function reservedBytes({ userId, excludeId } = {}) {
    const match = { status: { $in: ACTIVE_JOB_STATUSES }, ...(userId && { userId }), ...(excludeId && { _id: { $ne: objectId(excludeId) } }) };
    const r = await cache.wrap(`jobs:held:${userId || 'all'}:${excludeId || ''}`, userId ? { ttl: TTL, tags: [tags.userJobs(userId)] } : { ttl: GLOBAL_TTL },
      async () => ({ n: (await ProcessingJob.aggregate([{ $match: match }, { $group: { _id: null, n: { $sum: '$reservedBytes' } } }]))[0]?.n || 0 }));
    return r.n;
  }
