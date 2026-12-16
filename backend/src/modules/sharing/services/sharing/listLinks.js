import { sharingRepository } from '../../repositories/sharing.repository.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';

/** The owner's unexpired links, with file names. Only token hashes are stored, so addresses cannot be shown again. */
export async function listLinks(userId) {
  const found = await sharingRepository.listActive(userId);
  const names = new Map((await assetRepository.findNames(userId, found.map(l => l.assetId))).map(a => [a.id, a.originalName]));
  return found.map(l => ({ _id: l.id, assetId: l.assetId, assetName: names.get(l.assetId), expiresAt: l.expiresAt }));
}
