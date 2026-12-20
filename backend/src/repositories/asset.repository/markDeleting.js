import Asset from '../../models/Asset.js';
import { dropAssetCache } from './shared.js';

export async function markDeleting(ownerId, ids) {
  await Asset.updateMany({ _id: { $in: ids } }, { status: 'deleting' });
  dropAssetCache(ownerId);
}
