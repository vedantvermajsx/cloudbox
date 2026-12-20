import { fail, str } from '../../errors/AppError.js';

export function parseOtpCode(body) {
  const code = str(body.otp, 'code', 5);
  return /^\d{5}$/.test(code) ? code : fail(400, 'Invalid code');
}
