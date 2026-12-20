import RefreshSession from '../../models/RefreshSession.js';
import { cache, tags } from '../../services/cache.service.js';
import { SESSION_CACHE_TTL, sessionCacheKey } from './shared.js';

export async function sessionBelongsTo(sessionId, userId) {
  const owner = await cache.wrap(
    sessionCacheKey(sessionId),
    { ttl: SESSION_CACHE_TTL, tags: (ownerId) => [tags.userSessions(ownerId)] },
    async () => (await RefreshSession.findById(sessionId).select('userId').lean())?.userId ?? null,
  );
  return owner === String(userId);
}
