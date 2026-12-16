import { cache } from '../../../cache/cache.service.js';
import { TTL } from './shared.js';
import { mine } from './mine.js';
import Asset from '../../models/Asset.js';

/** [{ category, bytes, count }] for one owner. */
export const usageByCategory = ownerId => cache.wrap(`assets:usage:${ownerId}`, { ttl: TTL, tags: mine(ownerId) },
    async () => (await Asset.aggregate([{ $match: { ownerId } }, { $group: { _id: '$category', bytes: { $sum: '$size' }, n: { $sum: 1 } } }]))
      .map(g => ({ category: g._id, bytes: g.bytes, count: g.n })));
