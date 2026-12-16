import { LINK_TTLS } from '../../../../shared/constants/limits.js';
import { fail } from '../../../../shared/errors/AppError.js';
import { owned } from '../../../assets/services/asset.service.js';
import { randomBytes } from 'node:crypto';
import { sharingRepository } from '../../repositories/sharing.repository.js';
import { sha } from '../../../auth/services/auth.service.js';
import { env } from '../../../../config/env.js';

export async function createLink(userId, assetId, expiresIn) {
  if (!LINK_TTLS.includes(expiresIn)) fail(400, 'Choose 1 hour, 1 day or 7 days');
  const a = await owned(userId, assetId), token = randomBytes(32).toString('base64url');
  const l = await sharingRepository.create({ assetId: a.id, ownerId: userId, tokenHash: sha(token), expiresAt: new Date(Date.now() + expiresIn * 1000) });
  return { _id: l.id, assetId: a.id, assetName: a.originalName, expiresAt: l.expiresAt, url: `${env.CLIENT_URL}/s/${token}` };
}
