import { cache } from '../../../cache/cache.service.js';
import { TTL } from './shared.js';
import { mine } from './mine.js';
import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';

/** A public file by its random public id. */
export const findPublicByPublicId = publicId => cache.wrap(`asset:public:${publicId}`, { ttl: TTL, tags: a => mine(a.ownerId) },
    async () => plain(await Asset.findOne({ publicId, visibility: 'public', status: 'ready' }).lean()));
