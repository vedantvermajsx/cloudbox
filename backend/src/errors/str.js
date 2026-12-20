import { fail } from './fail.js';

export function str(value, fieldName, maxLength = 200) {
  const isValid = typeof value === 'string' && value.trim() && value.length <= maxLength;
  return isValid ? value.trim() : fail(400, `Invalid ${fieldName}`);
}
