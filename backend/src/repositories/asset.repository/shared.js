import { cache, tags } from '../../services/cache.service.js';

export const ASSET_CACHE_TTL = 30_000;
export const ASSET_GLOBAL_TTL = 10_000;
export const ASSET_SORTS = {
  date: { createdAt: -1 },
  name: { originalName: 1 },
  size: { size: -1 },
};

export const ownerTags = (ownerId) => [tags.userAssets(ownerId)];
export const dropAssetCache = (ownerId) => cache.invalidate(tags.userAssets(ownerId));
