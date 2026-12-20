import { createChallenge as buildAltchaChallenge } from 'altcha-lib';
import { ALGORITHM, CHALLENGE_TTL_MS, COST, hmacSecret, KEY_LENGTH } from './state.js';

export function createChallenge() {
  return buildAltchaChallenge({
    algorithm: ALGORITHM,
    cost: COST,
    keyLength: KEY_LENGTH,
    ...(hmacSecret && { hmacSignatureSecret: hmacSecret }),
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
}
