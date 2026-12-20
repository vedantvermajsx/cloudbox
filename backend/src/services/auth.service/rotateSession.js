import { randomUUID } from 'node:crypto';
import { fail } from '../../errors/AppError.js';
import { authRepository } from '../../repositories/auth.repository.js';
import { userRepository } from '../../repositories/user.repository.js';
import { WEEK_MS } from './config.js';
import { issueTokens } from './issueTokens.js';
import { readRefreshToken } from './readRefreshToken.js';

export async function rotateSession(response, token) {
  const claims = readRefreshToken(token);
  const nextJti = randomUUID();
  const session =
    claims && (await authRepository.rotateSession(claims.sid, claims.jti, nextJti, new Date(Date.now() + WEEK_MS)));

  if (!session && claims) {
    await authRepository.deleteSession(claims.sid);
  }

  const user = session && (await userRepository.findProfileById(session.userId));
  return user
    ? issueTokens(response, user, claims.sid, nextJti, session.remember)
    : fail(401, 'Session expired. Log in again.');
}
