import { isObjectId } from './isObjectId.js';

export function plain(value) {
  if (value == null) return value;
  if (isObjectId(value)) return value.toString();
  if (Array.isArray(value)) return value.map(plain);
  if (value instanceof Date || Buffer.isBuffer(value) || typeof value !== 'object') return value;

  const result = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key !== '__v') result[key] = plain(entry);
  }
  if (result._id !== undefined && result.id === undefined) {
    result.id = String(result._id);
  }
  return result;
}
