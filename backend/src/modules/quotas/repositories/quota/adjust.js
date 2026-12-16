import UsageRecord from '../../models/UsageRecord.js';
import { id } from './id.js';
import { drop } from './drop.js';

/** Moves bytes between "reserved" and "used". Negative reserved releases a reservation. */
export async function adjust(userId, day, { reserved = 0, used = 0 }) {
    await UsageRecord.updateOne({ _id: id(userId, day) }, { $inc: { reserved, used } });
    drop(userId);
  }
