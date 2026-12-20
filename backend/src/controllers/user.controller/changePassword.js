import argon2 from 'argon2';
import { fail } from '../../errors/AppError.js';
import { userRepository } from '../../repositories/user.repository.js';
import { passwordOf, setPassword } from '../../services/auth.service.js';
import { parseRawPassword } from '../../validators/auth.validator.js';

export async function changePassword(request, response) {
  const user = await userRepository.findByIdWithPassword(request.userId);
  if (!user) fail(401, 'Sign in to continue');
  const isCurrentValid =
    user.passwordHash && (await argon2.verify(user.passwordHash, parseRawPassword(request.body.currentPassword)));
  if (!isCurrentValid) fail(400, 'Current password is incorrect');
  await setPassword(user, passwordOf(request.body.newPassword));
  response.json({});
}
