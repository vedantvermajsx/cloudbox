import { Types } from 'mongoose';

const isObjectId = v => v instanceof Types.ObjectId || v?._bsontype === 'ObjectId';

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

/** Converts a Mongoose document (from create/insertMany) to the same plain shape as lean reads. */
export const fromDoc = doc => (doc ? plain(doc.toObject({ versionKey: false })) : null);

/** Duplicate unique-index error, without leaking MongoDB error codes into services. */
export const isDuplicate = e => e?.code === 11000;

/** Aggregation pipelines do not cast, so string ids must be converted by hand. */
export const objectId = v => (v == null ? v : new Types.ObjectId(String(v)));

export const newObjectId = () => new Types.ObjectId().toString();

export const escapeRegex = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
