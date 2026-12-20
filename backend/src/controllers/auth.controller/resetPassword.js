import { userRepository } from '../../repositories/user.repository.js';
import { consumeOtp, cookieOptions, passwordOf, setPassword } from '../../services/auth.service.js';
import { parseEmail, parseOtpCode } from '../../validators/auth.validator.js';

export async function resetPassword(request, response) {
  const email = parseEmail(request.body);
  const password = passwordOf(request.body.password);
  await consumeOtp(email, 'reset', parseOtpCode(request.body));
  const user = await userRepository.findByEmail(email);
  if (user) await setPassword(user, password);
  response.clearCookie('refresh', cookieOptions).json({});
}
