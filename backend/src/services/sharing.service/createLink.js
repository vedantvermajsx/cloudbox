import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { LINK_TTLS } from '../../constants/limits.js';
import { fail } from '../../errors/AppError.js';
import { sharingRepository } from '../../repositories/sharing.repository.js';
import { encryptToken } from '../../utils/crypto.js';
import { owned } from '../asset.service.js';
import { sha } from '../auth.service.js';

export async function createLink(userId, assetId, expiresIn) {
  const isUnlimited = expiresIn === null || expiresIn === 0;
  if (!isUnlimited && !LINK_TTLS.includes(expiresIn)) {
    fail(400, 'Choose 1 hour, 1 day, 7 days or no limit');
  }

  const asset = await owned(userId, assetId);
  if (asset.ai?.flagged) {
    fail(403, 'This file is flagged for review and cannot be shared until you dismiss the flag');
  }

  const token = randomBytes(32).toString('base64url');
  const expiresAt = isUnlimited ? null : new Date(Date.now() + expiresIn * 1000);
  const link = await sharingRepository.create({
    assetId: asset.id,
    ownerId: userId,
    tokenHash: sha(token),
    tokenEnc: encryptToken(token, env.JWT_REFRESH_SECRET),
    expiresAt,
  });

  return {
    _id: link.id,
    assetId: asset.id,
    assetName: asset.originalName,
    expiresAt: link.expiresAt,
    url: `${env.CLIENT_URL}/s/${token}`,
  };
}
