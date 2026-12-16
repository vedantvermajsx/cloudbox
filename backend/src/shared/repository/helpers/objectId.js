import { Types } from 'mongoose';

/** Aggregation pipelines do not cast, so string ids must be converted by hand. */
export const objectId = v => (v == null ? v : new Types.ObjectId(String(v)));
