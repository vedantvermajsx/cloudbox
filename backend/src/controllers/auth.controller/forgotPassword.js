import { userRepository } from '../../repositories/user.repository.js';
import { verifyPayload } from '../../services/altcha.service.js';
import { issueOtp } from '../../services/auth.service.js';
import { parseEmail } from '../../validators/auth.validator.js';

export async function forgotPassword(request, response) {
  await verifyPayload(request.body?.altcha ?? request.body?.captcha);
  const email = parseEmail(request.body);
  void userRepository
    .findNameByEmail(email)
    .then((user) => issueOtp(email, 'reset', Boolean(user), user?.name))
    .catch((error) => console.error('Reset code:', error.message));
  response.json({});
}
