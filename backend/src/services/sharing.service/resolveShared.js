import { fail } from '../../errors/AppError.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { sharingRepository } from '../../repositories/sharing.repository.js';
import { view } from '../asset.service.js';
import { sha } from '../auth.service.js';

export async function resolveShared(key) {
  const link = await sharingRepository.findActiveByTokenHash(sha(key));
  const asset = link
    ? await assetRepository.findReadyById(link.assetId)
    : await assetRepository.findPublicByPublicId(key);

  return asset ? view(asset) : fail(404, 'This link is private, expired or revoked');
}
