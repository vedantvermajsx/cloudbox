import { fail } from '../../errors/AppError.js';
import { issueOtp } from '../../services/auth.service.js';
import { pendingSignups } from '../../services/cache.service.js';
import { parseEmail } from '../../validators/auth.validator.js';

export async function resendOtp(request, response) {
  const email = parseEmail(request.body);
  const pending = pendingSignups.get(email);
  if (!pending) fail(410, 'Your sign-up expired. Please register again.');
  await issueOtp(email, 'verify', true, pending.name);
  response.json({});
}
