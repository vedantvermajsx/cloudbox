import { env } from '../../config/env.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { sharingRepository } from '../../repositories/sharing.repository.js';
import { decryptToken } from '../../utils/crypto.js';

export async function listLinks(userId) {
  const links = await sharingRepository.listActive(userId);
  const assetIds = links.map((link) => link.assetId);
  const assetNames = new Map(
    (await assetRepository.findNames(userId, assetIds)).map((asset) => [asset.id, asset.originalName]),
  );

  return links.map((link) => {
    const token = decryptToken(link.tokenEnc, env.JWT_REFRESH_SECRET);
    return {
      _id: link.id,
      assetId: link.assetId,
      assetName: assetNames.get(link.assetId),
      expiresAt: link.expiresAt,
      ...(token && { url: `${env.CLIENT_URL}/s/${token}` }),
    };
  });
}
