import { randomUUID } from 'node:crypto';
import { authRepository } from '../../repositories/auth.repository.js';
import { WEEK } from './shared.js';
import { issueTokens } from './issueTokens.js';

export async function startSession(res, user, remember) {
  const sid = randomUUID(), jti = randomUUID();
  await authRepository.createSession({ id: sid, jti, userId: user.id, remember, expiresAt: new Date(Date.now() + WEEK) });
  return issueTokens(res, user, sid, jti, remember);
}
