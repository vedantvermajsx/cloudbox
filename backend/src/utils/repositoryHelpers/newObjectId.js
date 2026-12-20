import { Types } from 'mongoose';

export function newObjectId() {
  return new Types.ObjectId().toString();
}
