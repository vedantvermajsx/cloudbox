import { cache } from '../../../cache/cache.service.js';
import { TTL } from './shared.js';
import { mine } from './mine.js';
import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';

/** A ready file owned by ownerId, or null. */
export const findOwnedReady = (ownerId, id) => cache.wrap(`asset:${ownerId}:${id}`, { ttl: TTL, tags: mine(ownerId) },
    async () => plain(await Asset.findOne({ _id: id, ownerId, status: 'ready' }).lean()));
