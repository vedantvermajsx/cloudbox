import { sharingRepository } from '../../repositories/sharing.repository.js';
import { sha } from '../../../auth/services/auth.service.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { view } from '../../../assets/services/asset.service.js';
import { fail } from '../../../../shared/errors/AppError.js';

/** A valid link token, or the random public ID of a public file. */
export async function resolveShared(key) {
  const link = await sharingRepository.findActiveByTokenHash(sha(key));
  const a = link ? await assetRepository.findReadyById(link.assetId) : await assetRepository.findPublicByPublicId(key);
  return a ? view(a) : fail(404, 'This link is private, expired or revoked');
}
