import { cache, tags } from '../services/cache.service.js';
import { plain } from '../utils/repositoryHelpers.js';
import UsageRecord from '../models/UsageRecord.js';

const id = (userId, day) => `${userId}:${day}`;

/** { id, used, reserved } for that day, or null if the user has not uploaded today. Cached. */
const findDaily = (userId, day) => cache.wrap(`usage:daily:${id(userId, day)}`, { ttl: 30_000, tags: [tags.userUsage(userId)] },
    async () => plain(await UsageRecord.findById(id(userId, day)).lean()));

const drop = userId => cache.invalidate(tags.userUsage(userId));

/** Adds `size` to the day's reserved bytes unless that would pass `limit`. One conditional update, so concurrent uploads cannot overshoot. */
async function reserveWithin(userId, day, size, limit) {
    const _id = id(userId, day);
    await UsageRecord.updateOne({ _id }, { $setOnInsert: { used: 0, reserved: 0 } }, { upsert: true });
    const ok = await UsageRecord.findOneAndUpdate({ _id, $expr: { $lte: [{ $add: ['$used', '$reserved', size] }, limit] } }, { $inc: { reserved: size } });
    drop(userId);
    return Boolean(ok);
  }

/** Moves bytes between "reserved" and "used". Negative reserved releases a reservation. */
async function adjust(userId, day, { reserved = 0, used = 0 }) {
    await UsageRecord.updateOne({ _id: id(userId, day) }, { $inc: { reserved, used } });
    drop(userId);
  }

export const quotaRepository = {
  findDaily,
  reserveWithin,
  adjust,
};
