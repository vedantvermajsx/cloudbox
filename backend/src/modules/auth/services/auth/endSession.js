import { readRefresh } from './readRefresh.js';
import { authRepository } from '../../repositories/auth.repository.js';

export async function endSession(token) {
  const claims = readRefresh(token);
  if (claims) await authRepository.deleteSession(claims.sid);
}
