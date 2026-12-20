import RefreshSession from '../../models/RefreshSession.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function rotateSession(sessionId, oldJti, newJti, expiresAt) {
  return plain(
    await RefreshSession.findOneAndUpdate({ _id: sessionId, jti: oldJti }, { jti: newJti, expiresAt }).lean(),
  );
}
