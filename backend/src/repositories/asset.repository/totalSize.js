import Asset from '../../models/Asset.js';
import { cache } from '../../services/cache.service.js';
import { ASSET_CACHE_TTL, ASSET_GLOBAL_TTL, ownerTags } from './shared.js';

export async function totalSize(ownerId) {
  const cacheOptions = ownerId
    ? { ttl: ASSET_CACHE_TTL, tags: ownerTags(ownerId) }
    : { ttl: ASSET_GLOBAL_TTL };

  const result = await cache.wrap(`assets:size:${ownerId || 'all'}`, cacheOptions, async () => {
    const rows = await Asset.aggregate([
      ...(ownerId ? [{ $match: { ownerId } }] : []),
      { $group: { _id: null, total: { $sum: { $add: ['$size', { $sum: '$qualities.size' }] } } } },
    ]);
    return { total: rows[0]?.total || 0 };
  });
  return result.total;
}
