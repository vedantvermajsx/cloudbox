import { randomUUID } from 'node:crypto';
import { authRepository } from '../../repositories/auth.repository.js';
import { WEEK_MS } from './config.js';
import { issueTokens } from './issueTokens.js';

export async function startSession(response, user, remember) {
  const sessionId = randomUUID();
  const jti = randomUUID();
  await authRepository.createSession({
    id: sessionId,
    jti,
    userId: user.id,
    remember,
    expiresAt: new Date(Date.now() + WEEK_MS),
  });
  return issueTokens(response, user, sessionId, jti, remember);
}
