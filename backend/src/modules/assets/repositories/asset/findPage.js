import { escapeRegex, plain } from '../../../../shared/repository/helpers.js';
import { SORTS, TTL } from './shared.js';
import { cache } from '../../../cache/cache.service.js';
import { mine } from './mine.js';
import Asset from '../../models/Asset.js';

/** One page of the owner's top-level ready files: { items, total }. */
export function findPage(ownerId, { search, category, sort, page, per, flagged }) {
    const filter = { ownerId, status: 'ready', sourceId: { $exists: false } };
    if (search) filter.originalName = { $regex: escapeRegex(search), $options: 'i' };
    if (category) filter.category = category;
    if (flagged) filter['ai.flagged'] = true;
    const order = Object.hasOwn(SORTS, sort) ? sort : 'date';
    return cache.wrap(`assets:page:${ownerId}:${JSON.stringify([search, category, order, page, per, !!flagged])}`, { ttl: TTL, tags: mine(ownerId) },
      async () => {
        const [items, total] = await Promise.all([
          Asset.find(filter).sort(SORTS[order]).skip((page - 1) * per).limit(per).lean(), Asset.countDocuments(filter)]);
        return { items: plain(items), total };
      });
  }
