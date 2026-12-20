import { cache, tags } from '../../services/cache.service.js';

export const PROFILE_TTL = 5 * 60_000;
export const profileCacheKey = (id) => `user:profile:${id}`;
export const dropUserCache = (id) => cache.invalidate(tags.userProfile(id));
