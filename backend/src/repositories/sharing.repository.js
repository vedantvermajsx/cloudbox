import { cache, tags } from '../services/cache.service.js';
import { fromDoc, plain } from '../utils/repositoryHelpers.js';
import ShareLink from '../models/ShareLink.js';

const drop = ownerId => cache.invalidate(tags.userLinks(ownerId));

async function create(data) {
    const link = fromDoc(await ShareLink.create(data));
    drop(link.ownerId);
    return link;
  }

const TTL = 30_000;

/** The unexpired link for a token hash, or null. Cached until it is revoked or expires. */
const findActiveByTokenHash = tokenHash => cache.wrap(`link:${tokenHash}`, { ttl: l => (l.expiresAt ? Math.min(TTL, l.expiresAt - Date.now()) : TTL), tags: l => [tags.userLinks(l.ownerId)] },
    async () => plain(await ShareLink.findOne({ tokenHash, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }).lean()));

// never keep an entry past the moment one of its links expires
const untilFirstExpiry = links => Math.min(TTL, ...links.filter(l => l.expiresAt).map(l => l.expiresAt - Date.now()));

/** The owner's unexpired links, newest first. Cached. */
async function listActive(ownerId) {
    const links = await cache.wrap(`links:list:${ownerId}`, { ttl: untilFirstExpiry, tags: [tags.userLinks(ownerId)] },
      async () => plain(await ShareLink.find({ ownerId, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }).sort({ createdAt: -1 }).lean()));
    // an empty list is a valid answer; wrap does not store null, so [] is stored as-is
    return links ?? [];
  }

const countActive = async ownerId => (await listActive(ownerId)).length;

/** True if a link was removed. */
async function deleteOwned(ownerId, id) {
    const removed = await ShareLink.findOneAndDelete({ _id: id, ownerId });
    drop(ownerId);
    return Boolean(removed);
  }

async function deleteByAssetIds(ownerId, assetIds) {
    await ShareLink.deleteMany({ assetId: { $in: assetIds.map(String) } });
    drop(ownerId);
  }

export const sharingRepository = {
  create,
  findActiveByTokenHash,
  listActive,
  countActive,
  deleteOwned,
  deleteByAssetIds,
};
