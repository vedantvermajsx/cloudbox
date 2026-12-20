import { cache, tags } from '../../services/cache.service.js';

export const quotaId = (userId, day) => `${userId}:${day}`;
export const dropQuotaCache = (userId) => cache.invalidate(tags.userUsage(userId));
