import Asset from '../../models/Asset.js';
import { dropAssetCache } from './shared.js';

export async function setVariantKey(ownerId, id, name, key) {
  const result = await Asset.updateOne({ _id: id, status: 'ready' }, { $set: { [`variants.${name}`]: key } });
  dropAssetCache(ownerId);
  return result.matchedCount > 0;
}
