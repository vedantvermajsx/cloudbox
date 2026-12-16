import { isObjectId } from './isObjectId.js';

/**
 * Turns a lean Mongoose result into a plain object that is safe to cache and to hand to services:
 * ObjectIds become strings, `id` mirrors `_id`, and `__v` is dropped. Dates stay Dates.
 * Services never receive Mongoose documents, so they cannot call .save() or leak the model.
 */
export function plain(value) {
  if (value == null) return value;
  if (isObjectId(value)) return value.toString();
  if (Array.isArray(value)) return value.map(plain);
  if (value instanceof Date || Buffer.isBuffer(value) || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) if (k !== '__v') out[k] = plain(v);
  if (out._id !== undefined && out.id === undefined) out.id = String(out._id);
  return out;
}
