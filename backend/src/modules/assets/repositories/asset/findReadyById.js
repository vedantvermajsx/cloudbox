import { cache } from '../../../cache/cache.service.js';
import { TTL } from './shared.js';
import { mine } from './mine.js';
import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';

/** A ready file by id alone (shared links, converter). */
export const findReadyById = id => cache.wrap(`asset:ready:${id}`, { ttl: TTL, tags: a => mine(a.ownerId) },
    async () => plain(await Asset.findOne({ _id: id, status: 'ready' }).lean()));
