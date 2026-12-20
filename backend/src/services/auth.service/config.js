import { createHmac } from 'node:crypto';
import { env, prod } from '../../config/env.js';

export const WEEK_MS = 7 * 86_400_000;
export const MAX_OTP_TRIES = 3;
export const OTP_LOCKED_MESSAGE = 'Too many wrong codes. That code was deleted, so request a new code.';
export const cookieOptions = {
  httpOnly: true,
  secure: prod,
  sameSite: prod ? 'none' : 'lax',
  path: '/api/auth',
};

const otpKey = createHmac('sha256', env.OTP_SECRET || env.JWT_REFRESH_SECRET)
  .update('cloudbox:otp:v1')
  .digest();

export function otpHash(email, purpose, code) {
  return createHmac('sha256', otpKey).update(`otp:${email}:${purpose}:${code}`).digest('hex');
}
