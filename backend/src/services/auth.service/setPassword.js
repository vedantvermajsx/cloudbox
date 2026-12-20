import { queueMail } from '../../queue/sendMail.job.js';
import { authRepository } from '../../repositories/auth.repository.js';
import { userRepository } from '../../repositories/user.repository.js';
import { passwordChangedEmail } from '../../templates/authEmails.js';
import { hashPassword } from './hashPassword.js';

export async function setPassword(user, password) {
  await userRepository.updatePasswordHash(user.id, await hashPassword(password));
  await Promise.all([
    authRepository.deleteUserSessions(user.id),
    authRepository.deleteResetOtps(user.email),
  ]);

  try {
    queueMail(user.email, passwordChangedEmail(user.name));
  } catch (error) {
    console.error('Email queue unavailable:', error.message);
  }
}
