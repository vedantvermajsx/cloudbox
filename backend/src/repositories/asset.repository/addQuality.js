import Asset from '../../models/Asset.js';
import { dropAssetCache } from './shared.js';

export async function addQuality(ownerId, id, quality) {
  await Asset.updateOne({ _id: id, status: 'ready' }, { $pull: { qualities: { label: quality.label } } });
  const result = await Asset.updateOne({ _id: id, status: 'ready' }, { $push: { qualities: quality } });
  dropAssetCache(ownerId);
  return result.matchedCount > 0;
}
