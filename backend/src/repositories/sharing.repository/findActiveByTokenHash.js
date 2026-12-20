import ShareLink from '../../models/ShareLink.js';
import { cache, tags } from '../../services/cache.service.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { LINK_CACHE_TTL } from './shared.js';

export function findActiveByTokenHash(tokenHash) {
  return cache.wrap(
    `link:${tokenHash}`,
    {
      ttl: (link) => (link.expiresAt ? Math.min(LINK_CACHE_TTL, link.expiresAt - Date.now()) : LINK_CACHE_TTL),
      tags: (link) => [tags.userLinks(link.ownerId)],
    },
    async () =>
      plain(
        await ShareLink.findOne({
          tokenHash,
          $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
        }).lean(),
      ),
  );
}
