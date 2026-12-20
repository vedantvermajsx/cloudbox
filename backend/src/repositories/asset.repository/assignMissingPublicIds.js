import Asset, { newPublicId } from '../../models/Asset.js';
import { dropAssetCache } from './shared.js';

export async function assignMissingPublicIds() {
  const assets = await Asset.find({ visibility: 'public', publicId: null }).select('ownerId').lean();
  for (const asset of assets) {
    await Asset.updateOne({ _id: asset._id }, { publicId: newPublicId() });
    dropAssetCache(asset.ownerId);
  }
}
