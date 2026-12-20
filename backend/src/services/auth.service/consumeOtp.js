import { fail } from '../../errors/AppError.js';
import { authRepository } from '../../repositories/auth.repository.js';
import { MAX_OTP_TRIES, OTP_LOCKED_MESSAGE, otpHash } from './config.js';

export async function consumeOtp(email, purpose, code) {
  const counted = await authRepository.countOtpAttempt(email, purpose, MAX_OTP_TRIES);
  if (!counted) {
    const locked = await authRepository.isOtpLocked(email, purpose, MAX_OTP_TRIES);
    fail(400, locked ? OTP_LOCKED_MESSAGE : 'Invalid or expired code. Request a new one.');
  }

  const record = await authRepository.takeOtp(email, purpose, otpHash(email, purpose, code));
  if (record) return record;

  const remainingTries = MAX_OTP_TRIES - counted.attempts;
  if (remainingTries > 0) {
    fail(400, `Wrong code. ${remainingTries} ${remainingTries === 1 ? 'try' : 'tries'} left.`);
  }

  await authRepository.lockOtp(counted.id, counted.hash);
  fail(400, OTP_LOCKED_MESSAGE);
}
