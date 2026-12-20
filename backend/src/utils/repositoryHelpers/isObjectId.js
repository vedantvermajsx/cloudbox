import { Types } from 'mongoose';

export function isObjectId(value) {
  return value instanceof Types.ObjectId || value?._bsontype === 'ObjectId';
}
