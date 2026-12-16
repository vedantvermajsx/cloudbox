import { tags } from '../../../cache/cache.service.js';

export const mine = ownerId => [tags.userAssets(ownerId)];
