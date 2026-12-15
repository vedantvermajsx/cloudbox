import { randomBytes } from 'node:crypto';
import ShareLink from '../models/ShareLink.js';
import Asset from '../../assets/models/Asset.js';
import { owned, view } from '../../assets/services/asset.service.js';
import { sha } from '../../auth/services/auth.service.js';
import { env } from '../../../config/env.js';
import { LINK_TTLS } from '../../../shared/constants/limits.js';
import { fail } from '../../../shared/errors/AppError.js';
export async function createLink(userId, assetId, expiresIn) {
  if (!LINK_TTLS.includes(expiresIn)) fail(400, 'Choose 1 hour, 1 day or 7 days');
  const a = await owned(userId, assetId), token = randomBytes(32).toString('base64url');
  const l = await ShareLink.create({ assetId: a.id, ownerId: userId, tokenHash: sha(token), expiresAt: new Date(Date.now() + expiresIn * 1000) });
  return { _id: l.id, assetId: a.id, assetName: a.originalName, expiresAt: l.expiresAt, url: `${env.CLIENT_URL}/s/${token}` };
}
/** A valid link token, or the random public ID of a public file. */
export async function resolveShared(key) {
  const link = await ShareLink.findOne({ tokenHash: sha(key), expiresAt: { $gt: new Date() } });
  const filter = link ? { _id: link.assetId } : { publicId: key, visibility: 'public' };
  const a = await Asset.findOne({ ...filter, status: 'ready' });
  return a ? view(a) : fail(404, 'This link is private, expired or revoked');
}
