import RefreshSession from '../../models/RefreshSession.js';

export function createSession({ id, jti, userId, remember, expiresAt }) {
  return RefreshSession.create({ _id: id, jti, userId, remember, expiresAt });
}
