import { LINK_TTLS } from '../../../../shared/constants/limits.js';
import { fail } from '../../../../shared/errors/AppError.js';
import { owned } from '../../../assets/services/asset.service.js';
import { randomBytes } from 'node:crypto';
import { sharingRepository } from '../../repositories/sharing.repository.js';
import { sha } from '../../../auth/services/auth.service.js';
import { encryptToken } from '../../../../shared/utils/crypto.js';
import { env } from '../../../../config/env.js';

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
