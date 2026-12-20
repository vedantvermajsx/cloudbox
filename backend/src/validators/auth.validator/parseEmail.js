import { fail, str } from '../../errors/AppError.js';

export function parseEmail(body) {
  const email = str(body.email, 'email', 254).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : fail(400, 'Invalid email');
}
