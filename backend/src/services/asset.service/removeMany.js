import { fail } from '../../errors/AppError.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { sharingRepository } from '../../repositories/sharing.repository.js';
import { purgeAsset } from '../purge.service.js';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export async function removeMany(userId, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 100) {
    fail(400, 'Send between 1 and 100 files');
  }

  const wanted = [...new Set(ids.map(String))];
  const valid = wanted.filter((id) => OBJECT_ID_PATTERN.test(id));
  const found = await assetRepository.findByIds(userId, valid);
  const foundIds = found.map((asset) => asset._id);

  if (foundIds.length) {
    await Promise.all([
      assetRepository.markDeleting(userId, foundIds),
      sharingRepository.deleteByAssetIds(userId, foundIds),
    ]);
  }

  (async () => {
    const queue = found.slice();
    const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
      for (let asset; (asset = queue.shift()); ) {
        await purgeAsset(asset).catch((error) => console.error('Delete cleanup:', error.message));
      }
    });
    await Promise.all(workers);
  })();

  const deletedSet = new Set(foundIds.map(String));
  return {
    deleted: [...deletedSet],
    missing: wanted.filter((id) => !deletedSet.has(id)),
  };
}
