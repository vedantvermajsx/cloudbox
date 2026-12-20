import Asset from '../../models/Asset.js';
import { cache } from '../../services/cache.service.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { ASSET_CACHE_TTL, ownerTags } from './shared.js';

export function findPublicByPublicId(publicId) {
  return cache.wrap(
    `asset:public:${publicId}`,
    { ttl: ASSET_CACHE_TTL, tags: (asset) => ownerTags(asset.ownerId) },
    async () => plain(await Asset.findOne({ publicId, visibility: 'public', status: 'ready' }).lean()),
  );
}
