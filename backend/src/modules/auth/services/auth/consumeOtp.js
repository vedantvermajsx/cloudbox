import { authRepository } from '../../repositories/auth.repository.js';
import { MAX_TRIES, LOCKED } from './shared.js';
import { fail } from '../../../../shared/errors/AppError.js';
import { otpHash } from './otpHash.js';

/** Single use. The third wrong guess deletes the code. */
export async function consumeOtp(email, purpose, code) {
  // counting first, atomically, means parallel guesses cannot get extra tries
  const counted = await authRepository.countOtpAttempt(email, purpose, MAX_TRIES);
  if (!counted) fail(400, await authRepository.isOtpLocked(email, purpose, MAX_TRIES) ? LOCKED : 'Invalid or expired code. Request a new one.');
  const record = await authRepository.takeOtp(email, purpose, otpHash(email, purpose, code));
  if (record) return record;
  const left = MAX_TRIES - counted.attempts;
  if (left > 0) fail(400, `Wrong code. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
  // remove only the code and allow a new one straight away
  await authRepository.lockOtp(counted.id, counted.hash);
  fail(400, LOCKED);
}
