import { readRefresh } from './readRefresh.js';
import { randomUUID } from 'node:crypto';
import { authRepository } from '../../repositories/auth.repository.js';
import { WEEK } from './shared.js';
import { userRepository } from '../../../users/repositories/user.repository.js';
import { issueTokens } from './issueTokens.js';
import { fail } from '../../../../shared/errors/AppError.js';

export async function rotateSession(res, token) {
  const claims = readRefresh(token), jti = randomUUID();
  const session = claims && await authRepository.rotateSession(claims.sid, claims.jti, jti, new Date(Date.now() + WEEK));
  if (!session && claims) await authRepository.deleteSession(claims.sid); // an old token was replayed
  const user = session && await userRepository.findProfileById(session.userId);
  return user ? issueTokens(res, user, claims.sid, jti, session.remember) : fail(401, 'Session expired. Log in again.');
}
