import Asset from '../../models/Asset.js';
import { dropAssetCache } from './shared.js';

export async function deleteMany(ownerId, ids) {
  await Asset.deleteMany({ _id: { $in: ids } });
  dropAssetCache(ownerId);
}
