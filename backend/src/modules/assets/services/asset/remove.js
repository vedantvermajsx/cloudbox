import { owned } from './owned.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { sharingRepository } from '../../../sharing/repositories/sharing.repository.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';

export async function remove(userId, id) {
  const a = await owned(userId, id);
  const children = await assetRepository.findChildren(a.id);
  const targets = [a, ...children], ids = targets.map(t => t._id);
  await assetRepository.markDeleting(userId, ids);
  await sharingRepository.deleteByAssetIds(userId, ids);
  const keys = targets.flatMap(t => [t.objectKey, ...Object.values(t.variants || {}).filter(k => typeof k === "string" && k)]);
  // if storage fails, the sweeper retries
  await Promise.all([...keys.map(k => storage.deleteObject(k)), ...ids.map(i => storage.deleteByPrefix(`derived/${i}/`))])
    .then(() => assetRepository.deleteMany(userId, ids))
    .catch((e) => console.error(e.message));
}
