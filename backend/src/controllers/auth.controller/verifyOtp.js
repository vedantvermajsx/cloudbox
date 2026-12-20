import { fail } from '../../errors/AppError.js';
import { userRepository } from '../../repositories/user.repository.js';
import { consumeOtp } from '../../services/auth.service.js';
import { pendingSignups } from '../../services/cache.service.js';
import { isDuplicate } from '../../utils/repositoryHelpers.js';
import { parseEmail, parseOtpCode } from '../../validators/auth.validator.js';

export async function verifyOtp(request, response) {
  const email = parseEmail(request.body);
  await consumeOtp(email, 'verify', parseOtpCode(request.body));
  const pending = pendingSignups.get(email);
  if (!pending) fail(410, 'Your sign-up expired. Please register again.');

  await userRepository.create({ email, ...pending }).catch((error) => {
    if (isDuplicate(error)) fail(409, 'That email is already registered');
    throw error;
  });
  pendingSignups.delete(email);
  response.status(201).json({});
}
