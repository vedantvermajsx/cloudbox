import { cache, tags } from '../../../cache/cache.service.js';
import { TTL } from './shared.js';
import { plain } from '../../../../shared/repository/helpers.js';
import ShareLink from '../../models/ShareLink.js';

/** The unexpired link for a token hash, or null. Cached until it is revoked or expires. */
export const findActiveByTokenHash = tokenHash => cache.wrap(`link:${tokenHash}`, { ttl: l => (l.expiresAt ? Math.min(TTL, l.expiresAt - Date.now()) : TTL), tags: l => [tags.userLinks(l.ownerId)] },
    async () => plain(await ShareLink.findOne({ tokenHash, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }).lean()));
