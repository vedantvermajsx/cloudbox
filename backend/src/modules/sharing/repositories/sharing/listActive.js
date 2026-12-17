import { cache, tags } from '../../../cache/cache.service.js';
import { untilFirstExpiry } from './untilFirstExpiry.js';
import { plain } from '../../../../shared/repository/helpers.js';
import ShareLink from '../../models/ShareLink.js';

/** The owner's unexpired links, newest first. Cached. */
export async function listActive(ownerId) {
    const links = await cache.wrap(`links:list:${ownerId}`, { ttl: untilFirstExpiry, tags: [tags.userLinks(ownerId)] },
      async () => plain(await ShareLink.find({ ownerId, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }).sort({ createdAt: -1 }).lean()));
    // an empty list is a valid answer; wrap does not store null, so [] is stored as-is
    return links ?? [];
  }
