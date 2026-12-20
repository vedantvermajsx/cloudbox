import Asset from '../../models/Asset.js';
import { cache } from '../../services/cache.service.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { ASSET_CACHE_TTL, ownerTags } from './shared.js';

export function findReadyById(id) {
  return cache.wrap(
    `asset:ready:${id}`,
    { ttl: ASSET_CACHE_TTL, tags: (asset) => ownerTags(asset.ownerId) },
    async () => plain(await Asset.findOne({ _id: id, status: 'ready' }).lean()),
  );
}
