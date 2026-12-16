import { sharingRepository } from '../../../sharing/repositories/sharing.repository.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { sha } from '../../../auth/services/auth.service.js';
import { fail } from '../../../../shared/errors/AppError.js';

/**
 * The file a delivery URL points at: a public file's random id, or a live share-link token (same keys as /api/shared).
 * Checked on every request, so unpublishing a file or revoking a link stops delivery at once even though derived copies stay cached.
 */
export async function resolveSource(key) {
  if (!/^[\w-]{16,64}$/.test(key)) fail(404, 'Not found');
  const link = await sharingRepository.findActiveByTokenHash(sha(key));
  const asset = link ? await assetRepository.findReadyById(link.assetId) : await assetRepository.findPublicByPublicId(key);
  return asset ? { asset, viaLink: Boolean(link) } : fail(404, 'Not found');
}
