import { userRepository } from '../../../users/repositories/user.repository.js';
import { hashPassword } from './hashPassword.js';
import { authRepository } from '../../repositories/auth.repository.js';
import { queueMail } from '../../../queue/jobs/sendMail.job.js';
import { passwordChangedEmail } from '../../../notifications/templates/otpEmail.js';

/** Used by reset and change: signs out every device and tells the owner. */
export async function setPassword(user, password) {
  await userRepository.updatePasswordHash(user.id, await hashPassword(password));
  await Promise.all([authRepository.deleteUserSessions(user.id), authRepository.deleteResetOtps(user.email)]);
  try { queueMail(user.email, passwordChangedEmail(user.name)); }
  catch (e) { console.error('Email queue unavailable:', e.message); }
}
