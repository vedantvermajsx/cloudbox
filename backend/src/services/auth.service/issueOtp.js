import { randomInt } from 'node:crypto';
import { PENDING_SIGNUP_MS } from '../../constants/limits.js';
import { fail } from '../../errors/AppError.js';
import { queueMail } from '../../queue/sendMail.job.js';
import { authRepository } from '../../repositories/auth.repository.js';
import { otpEmail } from '../../templates/authEmails.js';
import { isDuplicate } from '../../utils/repositoryHelpers.js';
import { otpHash } from './config.js';

export async function issueOtp(email, purpose, deliver = true, name) {
  const code = String(randomInt(0, 100_000)).padStart(5, '0');
  const now = Date.now();
  const hash = otpHash(email, purpose, code);

  try {
    await authRepository.saveOtp(
      email,
      purpose,
      {
        hash,
        attempts: 0,
        sentAt: new Date(now),
        expiresAt: new Date(now + 300_000),
        purgeAt: new Date(now + PENDING_SIGNUP_MS),
      },
      new Date(now - 60_000),
    );
  } catch (error) {
    if (isDuplicate(error)) fail(429, 'Wait a minute before requesting another code');
    throw error;
  }

  if (!deliver) return;

  const allowRetry = () => authRepository.releaseOtpCooldown(email, purpose, hash);
  try {
    queueMail(email, otpEmail(purpose, code, name), { onFailed: allowRetry });
  } catch (error) {
    console.error('Email queue unavailable:', error.message);
    await authRepository
      .retireOtp(email, purpose, hash)
      .catch((retireError) => console.error('Could not retire OTP:', retireError.message));
    fail(503, 'We could not send the email. Try again.');
  }
}
