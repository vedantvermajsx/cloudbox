import { verifySolution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';
import { fail } from '../../../../shared/errors/AppError.js';
import { CHALLENGE_TTL_MS, hmacSecret, spentChallenges } from './shared.js';

const decode = value => {
  if (typeof value !== 'string' || value.length === 0 || value.length > 4096) return null;
  try { return JSON.parse(Buffer.from(value, 'base64').toString('utf8')); } catch { return null; }
};

/**
 * Check the payload the widget submits (base64 of the solved challenge and its
 * solution) and refuse to accept the same challenge twice.
 */
export async function verifyPayload(value) {
  if (!hmacSecret) return; // development/test only; production requires ALTCHA_HMAC_SECRET
  const { challenge, solution } = decode(value) ?? {};
  const id = challenge?.parameters?.nonce;
  if (!id || !solution) fail(400, 'CAPTCHA failed. Try again.');

  let result;
  // A malformed payload can make the library throw; treat that as a failed check.
  try { result = await verifySolution({ challenge, solution, deriveKey, hmacSignatureSecret: hmacSecret }); }
  catch { result = null; }
  // The same challenge twice means the payload was captured and replayed.
  if (!result?.verified || spentChallenges.get(id)) fail(400, 'CAPTCHA failed. Try again.');
  spentChallenges.set(id, true, CHALLENGE_TTL_MS);
}
