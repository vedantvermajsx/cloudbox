import RefreshSession from '../../models/RefreshSession.js';
import { cache } from '../../../cache/cache.service.js';
import { sessionKey } from './sessionKey.js';

export async function deleteSession(sid) {
    await RefreshSession.deleteOne({ _id: sid });
    cache.del(sessionKey(sid));
  }
