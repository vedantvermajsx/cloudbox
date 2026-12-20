import RefreshSession from '../../models/RefreshSession.js';
import { cache, tags } from '../../services/cache.service.js';

export async function deleteUserSessions(userId) {
  await RefreshSession.deleteMany({ userId });
  cache.invalidate(tags.userSessions(userId));
}
