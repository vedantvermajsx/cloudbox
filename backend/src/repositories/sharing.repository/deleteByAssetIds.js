import ShareLink from '../../models/ShareLink.js';
import { dropSharingCache } from './shared.js';

export async function deleteByAssetIds(ownerId, assetIds) {
  await ShareLink.deleteMany({ assetId: { $in: assetIds.map(String) } });
  dropSharingCache(ownerId);
}
