import { Types } from 'mongoose';

export const isObjectId = v => v instanceof Types.ObjectId || v?._bsontype === 'ObjectId';
