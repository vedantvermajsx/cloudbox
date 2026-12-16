import { cache, tags } from '../../../cache/cache.service.js';
import { id } from './id.js';
import { plain } from '../../../../shared/repository/helpers.js';
import UsageRecord from '../../models/UsageRecord.js';

/** { id, used, reserved } for that day, or null if the user has not uploaded today. Cached. */
export const findDaily = (userId, day) => cache.wrap(`usage:daily:${id(userId, day)}`, { ttl: 30_000, tags: [tags.userUsage(userId)] },
    async () => plain(await UsageRecord.findById(id(userId, day)).lean()));
