import ShareLink from '../../models/ShareLink.js';
import { cache, tags } from '../../services/cache.service.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { untilFirstExpiry } from './shared.js';

export async function listActive(ownerId) {
  const links = await cache.wrap(
    `links:list:${ownerId}`,
    { ttl: untilFirstExpiry, tags: [tags.userLinks(ownerId)] },
    async () =>
      plain(
        await ShareLink.find({
          ownerId,
          $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
        })
          .sort({ createdAt: -1 })
          .lean(),
      ),
  );
  return links ?? [];
}
