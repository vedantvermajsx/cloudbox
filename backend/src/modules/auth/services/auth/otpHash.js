import { createHmac } from 'node:crypto';
import { otpKey } from './shared.js';

export const otpHash = (email, purpose, code) => createHmac('sha256', otpKey).update(`otp:${email}:${purpose}:${code}`).digest('hex');
