import { fail } from '../../errors/AppError.js';

export function passwordOf(value) {
  const isValid = typeof value === 'string' && value.length >= 8 && value.length <= 128;
  return isValid ? value : fail(400, 'Password needs 8 to 128 characters');
}
