import { id } from './id.js';
import UsageRecord from '../../models/UsageRecord.js';
import { drop } from './drop.js';

/** Adds `size` to the day's reserved bytes unless that would pass `limit`. One conditional update, so concurrent uploads cannot overshoot. */
export async function reserveWithin(userId, day, size, limit) {
    const _id = id(userId, day);
    await UsageRecord.updateOne({ _id }, { $setOnInsert: { used: 0, reserved: 0 } }, { upsert: true });
    const ok = await UsageRecord.findOneAndUpdate({ _id, $expr: { $lte: [{ $add: ['$used', '$reserved', size] }, limit] } }, { $inc: { reserved: size } });
    drop(userId);
    return Boolean(ok);
  }
