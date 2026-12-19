import { randomBytes } from 'node:crypto';
import { LINK_TTLS } from '../constants/limits.js';
import { fail } from '../errors/AppError.js';
import { owned, view } from './asset.service.js';
import { sharingRepository } from '../repositories/sharing.repository.js';
import { sha } from './auth.service.js';
import { encryptToken, decryptToken } from '../utils/crypto.js';
import { env } from '../config/env.js';
import { assetRepository } from '../repositories/asset.repository.js';

export async function createLink(userId, assetId, expiresIn) {
  const unlimited = expiresIn === null || expiresIn === 0;
  if (!unlimited && !LINK_TTLS.includes(expiresIn)) fail(400, 'Choose 1 hour, 1 day, 7 days or no limit');
  const a = await owned(userId, assetId), token = randomBytes(32).toString('base64url');
  // A file flagged for review can never be published; the owner must dismiss the flag first.
  if (a.ai?.flagged) fail(403, 'This file is flagged for review and cannot be shared until you dismiss the flag');
  const expiresAt = unlimited ? null : new Date(Date.now() + expiresIn * 1000);
  const l = await sharingRepository.create({ assetId: a.id, ownerId: userId, tokenHash: sha(token), tokenEnc: encryptToken(token, env.JWT_REFRESH_SECRET), expiresAt });
  return { _id: l.id, assetId: a.id, assetName: a.originalName, expiresAt: l.expiresAt, url: `${env.CLIENT_URL}/s/${token}` };
}

/** A valid link token, or the random public ID of a public file. */
export async function resolveShared(key) {
  const link = await sharingRepository.findActiveByTokenHash(sha(key));
  const a = link ? await assetRepository.findReadyById(link.assetId) : await assetRepository.findPublicByPublicId(key);
  return a ? view(a) : fail(404, 'This link is private, expired or revoked');
}

/** The owner's unexpired links, with file names and persisted share URLs. */
export async function listLinks(userId) {
  const found = await sharingRepository.listActive(userId);
  const names = new Map((await assetRepository.findNames(userId, found.map(l => l.assetId))).map(a => [a.id, a.originalName]));
  return found.map(l => {
    const token = decryptToken(l.tokenEnc, env.JWT_REFRESH_SECRET);
    return {
      _id: l.id,
      assetId: l.assetId,
      assetName: names.get(l.assetId),
      expiresAt: l.expiresAt,
      ...(token && { url: `${env.CLIENT_URL}/s/${token}` }),
    };
  });
}

export async function revokeLink(userId, id) {
  if (!await sharingRepository.deleteOwned(userId, id)) fail(404, 'Link not found');
}
