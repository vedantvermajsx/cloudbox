import { sharingRepository } from '../../repositories/sharing.repository.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { decryptToken } from '../../../../shared/utils/crypto.js';
import { env } from '../../../../config/env.js';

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
