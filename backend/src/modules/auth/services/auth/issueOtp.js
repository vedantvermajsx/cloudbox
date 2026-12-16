import { randomInt } from 'node:crypto';
import { otpHash } from './otpHash.js';
import { authRepository } from '../../repositories/auth.repository.js';
import { PENDING_SIGNUP_MS } from '../../../../shared/constants/limits.js';
import { isDuplicate } from '../../../../shared/repository/helpers.js';
import { fail } from '../../../../shared/errors/AppError.js';
import { queueMail } from '../../../queue/jobs/sendMail.job.js';
import { otpEmail } from '../../../notifications/templates/otpEmail.js';

/** Creates or replaces the code (the old one stops working). At most one per minute. */
export async function issueOtp(email, purpose, deliver = true, name) {
  const code = String(randomInt(0, 100000)).padStart(5, '0'), now = Date.now();
  const hash = otpHash(email, purpose, code);
  try {
    await authRepository.saveOtp(email, purpose,
      { hash, attempts: 0, sentAt: new Date(now), expiresAt: new Date(now + 300_000), purgeAt: new Date(now + PENDING_SIGNUP_MS) }, new Date(now - 60_000));
  } catch (e) {
    if (isDuplicate(e)) fail(429, 'Wait a minute before requesting another code');
    throw e;
  }
  if (!deliver) return;
  // If every retry fails, allow an immediate resend. Keep the code itself
  // valid in case EmailJS accepted an attempt but the response was lost. The
  // hash check leaves a newer code untouched.
  const allowRetry = () => authRepository.releaseOtpCooldown(email, purpose, hash);
  try {
    queueMail(email, otpEmail(purpose, code, name), { onFailed: allowRetry });
  } catch (e) {
    console.error('Email queue unavailable:', e.message);
    // No send was attempted, so retire the code as well as the cooldown.
    await authRepository.retireOtp(email, purpose, hash)
      .catch(err => console.error('Could not retire OTP:', err.message));
    fail(503, 'We could not send the email. Try again.');
  }
}
