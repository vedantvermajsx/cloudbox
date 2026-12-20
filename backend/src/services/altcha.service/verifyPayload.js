import { verifySolution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';
import { fail } from '../../errors/AppError.js';
import { decodePayload } from './decodePayload.js';
import { CHALLENGE_TTL_MS, hmacSecret, spentChallenges } from './state.js';

export async function verifyPayload(value) {
  if (!hmacSecret) return;
  const { challenge, solution } = decodePayload(value) ?? {};
  const nonce = challenge?.parameters?.nonce;
  if (!nonce || !solution) fail(400, 'CAPTCHA failed. Try again.');

  let result;
  try {
    result = await verifySolution({
      challenge,
      solution,
      deriveKey,
      hmacSignatureSecret: hmacSecret,
    });
  } catch {
    result = null;
  }

  if (!result?.verified || spentChallenges.get(nonce)) {
    fail(400, 'CAPTCHA failed. Try again.');
  }
  spentChallenges.set(nonce, true, CHALLENGE_TTL_MS);
}
