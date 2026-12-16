import { createHmac } from 'node:crypto';
import { env, prod } from '../../../../config/env.js';

export const WEEK = 7 * 86400_000;
// Domain-separate the OTP key from the refresh-token key. OTP_SECRET is
// optional; without it the key is derived from JWT_REFRESH_SECRET.
export const otpKey = createHmac('sha256', env.OTP_SECRET || env.JWT_REFRESH_SECRET).update('cloudbox:otp:v1').digest();
export const MAX_TRIES = 3;
export const LOCKED = 'Too many wrong codes. That code was deleted, so request a new code.';
export const cookieOptions = { httpOnly: true, secure: prod, sameSite: prod ? 'none' : 'lax', path: '/api/auth' };
