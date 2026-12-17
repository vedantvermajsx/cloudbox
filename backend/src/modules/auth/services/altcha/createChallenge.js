import { createChallenge as altchaChallenge } from 'altcha-lib';
import { ALGORITHM, CHALLENGE_TTL_MS, COST, KEY_LENGTH, hmacSecret } from './shared.js';

/** Issue a signed, expiring challenge for the widget to solve in the browser. */
export function createChallenge() {
  return altchaChallenge({
    algorithm: ALGORITHM,
    cost: COST,
    keyLength: KEY_LENGTH,
    // without a secret (development/test) the challenge is issued unsigned
    ...(hmacSecret && { hmacSignatureSecret: hmacSecret }),
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
}