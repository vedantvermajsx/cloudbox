import Asset from '../../models/Asset.js';
import { cache } from '../../services/cache.service.js';
import { ASSET_CACHE_TTL, ownerTags } from './shared.js';

export function usageByCategory(ownerId) {
  return cache.wrap(`assets:usage:${ownerId}`, { ttl: ASSET_CACHE_TTL, tags: ownerTags(ownerId) }, async () => {
    const groups = await Asset.aggregate([
      { $match: { ownerId } },
      {
        $group: {
          _id: '$category',
          bytes: { $sum: { $add: ['$size', { $sum: '$qualities.size' }] } },
          count: { $sum: 1 },
        },
      },
    ]);
    return groups.map((group) => ({ category: group._id, bytes: group.bytes, count: group.count }));
  });
}
