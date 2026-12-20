import { cache, tags } from '../../services/cache.service.js';

export const LINK_CACHE_TTL = 30_000;
export const dropSharingCache = (ownerId) => cache.invalidate(tags.userLinks(ownerId));
export const untilFirstExpiry = (links) =>
  Math.min(LINK_CACHE_TTL, ...links.filter((link) => link.expiresAt).map((link) => link.expiresAt - Date.now()));
