import { cache, tags } from '../../../cache/cache.service.js';

export const drop = id => cache.invalidate(tags.userProfile(id));
