import { cache, tags } from '../../../cache/cache.service.js';

export const drop = ownerId => cache.invalidate(tags.userAssets(ownerId));
