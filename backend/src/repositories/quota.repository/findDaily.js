import UsageRecord from '../../models/UsageRecord.js';
import { cache, tags } from '../../services/cache.service.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { quotaId } from './shared.js';

export function findDaily(userId, day) {
  const key = quotaId(userId, day);
  return cache.wrap(
    `usage:daily:${key}`,
    { ttl: 30_000, tags: [tags.userUsage(userId)] },
    async () => plain(await UsageRecord.findById(key).lean()),
  );
}
