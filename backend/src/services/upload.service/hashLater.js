import { assetRepository } from '../../repositories/asset.repository.js';
import * as storage from '../../storage/filebase.adapter.js';

export function hashLater(userId, assetId, objectKey) {
  return storage
    .hashObject(objectKey)
    .then((contentHash) => assetRepository.update(userId, assetId, { set: { contentHash } }))
    .catch((error) => console.error('Hash:', error.message));
}
