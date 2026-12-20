import Asset from '../../models/Asset.js';
import { fromDoc } from '../../utils/repositoryHelpers.js';
import { dropAssetCache } from './shared.js';

export async function create(data) {
  const asset = fromDoc(await Asset.create(data));
  dropAssetCache(asset.ownerId);
  return asset;
}
