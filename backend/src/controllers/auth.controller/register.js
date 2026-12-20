import { PENDING_SIGNUP_MS } from '../../constants/limits.js';
import { fail, str } from '../../errors/AppError.js';
import { userRepository } from '../../repositories/user.repository.js';
import { verifyPayload } from '../../services/altcha.service.js';
import { hashPassword, issueOtp, passwordOf } from '../../services/auth.service.js';
import { pendingSignups } from '../../services/cache.service.js';
import { parseEmail } from '../../validators/auth.validator.js';

export async function register(request, response) {
  await verifyPayload(request.body?.altcha ?? request.body?.captcha);
  const email = parseEmail(request.body);
  const name = str(request.body.name, 'name', 80);
  const password = passwordOf(request.body.password);

  if (await userRepository.existsByEmail(email)) {
    fail(409, 'That email is already registered. Log in or reset your password.');
  }

  const pending = { name, passwordHash: await hashPassword(password) };
  await issueOtp(email, 'verify', true, name);
  pendingSignups.set(email, pending, PENDING_SIGNUP_MS);
  response.status(202).json({});
}
