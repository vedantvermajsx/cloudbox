import { cache, tags } from '../../services/cache.service.js';

export const UPLOAD_CACHE_TTL = 30_000;
export const UPLOAD_GLOBAL_TTL = 10_000;
export const dropUploadCache = (userId) => cache.invalidate(tags.userUploads(userId));
