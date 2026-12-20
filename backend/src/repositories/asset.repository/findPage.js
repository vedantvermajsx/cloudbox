import Asset from '../../models/Asset.js';
import { cache } from '../../services/cache.service.js';
import { escapeRegex, plain } from '../../utils/repositoryHelpers.js';
import { ASSET_CACHE_TTL, ASSET_SORTS, ownerTags } from './shared.js';

export function findPage(ownerId, { search, category, sort, page, per, flagged }) {
  const filter = { ownerId, status: 'ready' };
  if (search) filter.originalName = { $regex: escapeRegex(search), $options: 'i' };
  if (category) filter.category = category;
  if (flagged) filter['ai.flagged'] = true;

  const orderKey = Object.hasOwn(ASSET_SORTS, sort) ? sort : 'date';
  const cacheKey = `assets:page:${ownerId}:${JSON.stringify([search, category, orderKey, page, per, Boolean(flagged)])}`;

  return cache.wrap(cacheKey, { ttl: ASSET_CACHE_TTL, tags: ownerTags(ownerId) }, async () => {
    const [items, total] = await Promise.all([
      Asset.find(filter)
        .sort(ASSET_SORTS[orderKey])
        .skip((page - 1) * per)
        .limit(per)
        .lean(),
      Asset.countDocuments(filter),
    ]);
    return { items: plain(items), total };
  });
}
