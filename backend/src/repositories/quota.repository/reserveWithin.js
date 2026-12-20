import UsageRecord from '../../models/UsageRecord.js';
import { dropQuotaCache, quotaId } from './shared.js';

export async function reserveWithin(userId, day, size, limit) {
  const id = quotaId(userId, day);
  await UsageRecord.updateOne({ _id: id }, { $setOnInsert: { used: 0, reserved: 0 } }, { upsert: true });
  const updated = await UsageRecord.findOneAndUpdate(
    { _id: id, $expr: { $lte: [{ $add: ['$used', '$reserved', size] }, limit] } },
    { $inc: { reserved: size } },
  );
  dropQuotaCache(userId);
  return Boolean(updated);
}
