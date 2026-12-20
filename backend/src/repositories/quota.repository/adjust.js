import UsageRecord from '../../models/UsageRecord.js';
import { dropQuotaCache, quotaId } from './shared.js';

export async function adjust(userId, day, { reserved = 0, used = 0 }) {
  await UsageRecord.updateOne({ _id: quotaId(userId, day) }, { $inc: { reserved, used } });
  dropQuotaCache(userId);
}
