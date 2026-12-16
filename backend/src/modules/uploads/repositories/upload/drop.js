import { cache, tags } from '../../../cache/cache.service.js';

export const drop = userId => cache.invalidate(tags.userUploads(userId));
