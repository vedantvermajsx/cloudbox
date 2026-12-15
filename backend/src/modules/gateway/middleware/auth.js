import jwt from 'jsonwebtoken';
import RefreshSession from '../../auth/models/RefreshSession.js';
import { cachedSession } from '../../cache/cache.service.js';
import { env } from '../../../config/env.js';
import { fail } from '../../../shared/errors/AppError.js';
export async function auth(req, res, next) {
  let claims;
  try { claims = jwt.verify(req.headers.authorization?.replace('Bearer ', ''), env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }); }
  catch { fail(401, 'Sign in to continue'); }
  // logout and password changes take effect at once, not when the token expires
  if (!await cachedSession(claims.sid, claims.sub, () => RefreshSession.exists({ _id: claims.sid, userId: claims.sub }))) fail(401, 'Sign in to continue');
  req.userId = claims.sub;
  next();
}
