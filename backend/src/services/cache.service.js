import { Cache } from './cache.service/Cache.js';
import { CacheService } from './cache.service/CacheService.js';

export { Cache, CacheService };
export { tags } from './cache.service/tags.js';

export const pendingSignups = new Cache();
export const cache = new CacheService({ enabled: process.env.CACHE_DISABLED !== '1' });
