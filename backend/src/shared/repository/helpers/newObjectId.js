import { Types } from 'mongoose';

export const newObjectId = () => new Types.ObjectId().toString();
