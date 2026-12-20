import { assetRepository } from '../../repositories/asset.repository.js';
import { sharingRepository } from '../../repositories/sharing.repository.js';
import { purgeAsset } from '../purge.service.js';
import { owned } from './owned.js';

export async function remove(userId, id) {
  const asset = await owned(userId, id);
  await Promise.all([
    assetRepository.markDeleting(userId, [asset._id]),
    sharingRepository.deleteByAssetIds(userId, [asset._id]),
  ]);

  assetRepository
    .findDeletingById(userId, asset._id)
    .then((fresh) => purgeAsset(fresh || asset))
    .catch((error) => console.error('Delete cleanup:', error.message));
}
