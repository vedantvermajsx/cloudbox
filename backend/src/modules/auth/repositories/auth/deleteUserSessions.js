import RefreshSession from '../../models/RefreshSession.js';
import { cache, tags } from '../../../cache/cache.service.js';

/** Signs the user out everywhere. */
export async function deleteUserSessions(userId) {
    await RefreshSession.deleteMany({ userId });
    cache.invalidate(tags.userSessions(userId));
  }
