import RefreshSession from '../../models/RefreshSession.js';
import { cache } from '../../services/cache.service.js';
import { sessionCacheKey } from './shared.js';

export async function deleteSession(sessionId) {
  await RefreshSession.deleteOne({ _id: sessionId });
  cache.del(sessionCacheKey(sessionId));
}
