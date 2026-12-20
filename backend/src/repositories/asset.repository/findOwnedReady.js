import Asset from '../../models/Asset.js';
import { cache } from '../../services/cache.service.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { ASSET_CACHE_TTL, ownerTags } from './shared.js';

export function findOwnedReady(ownerId, id) {
  return cache.wrap(
    `asset:${ownerId}:${id}`,
    { ttl: ASSET_CACHE_TTL, tags: ownerTags(ownerId) },
    async () => plain(await Asset.findOne({ _id: id, ownerId, status: 'ready' }).lean()),
  );
}
