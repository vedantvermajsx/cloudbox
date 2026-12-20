import { authRepository } from '../../repositories/auth.repository.js';
import { readRefreshToken } from './readRefreshToken.js';

export async function endSession(token) {
  const claims = readRefreshToken(token);
  if (claims) await authRepository.deleteSession(claims.sid);
}
