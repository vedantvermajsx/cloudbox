import RefreshSession from '../../models/RefreshSession.js';

export const createSession = ({ id, jti, userId, remember, expiresAt }) => RefreshSession.create({ _id: id, jti, userId, remember, expiresAt });
