import { Types } from 'mongoose';

export function objectId(value) {
  return value == null ? value : new Types.ObjectId(String(value));
}
