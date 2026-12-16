import { cache, tags } from '../../../cache/cache.service.js';
import { sessionKey } from './sessionKey.js';
import { SESSION_TTL } from './shared.js';
import RefreshSession from '../../models/RefreshSession.js';

/** True while the session exists and belongs to userId. Runs on every authenticated request, so it is cached (positive results only). */
export async function sessionBelongsTo(sid, userId) {
    const owner = await cache.wrap(sessionKey(sid), { ttl: SESSION_TTL, tags: id => [tags.userSessions(id)] },
      async () => (await RefreshSession.findById(sid).select('userId').lean())?.userId ?? null);
    return owner === String(userId);
  }
