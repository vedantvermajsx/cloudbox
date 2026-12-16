import ShareLink from '../../models/ShareLink.js';
import { drop } from './drop.js';

export async function deleteByAssetIds(ownerId, assetIds) {
    await ShareLink.deleteMany({ assetId: { $in: assetIds.map(String) } });
    drop(ownerId);
  }
