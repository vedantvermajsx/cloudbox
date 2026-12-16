import { cache } from '../../../cache/cache.service.js';
import { TTL } from './shared.js';
import { mine } from './mine.js';
import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';

/** Ready converted copies of a source file. */
export async function findReadyVariants(ownerId, sourceId) {
    return cache.wrap(`asset:variants:${ownerId}:${sourceId}`, { ttl: TTL, tags: mine(ownerId) },
      async () => plain(await Asset.find({ sourceId, status: 'ready' }).lean()));
  }
