import Asset from '../../models/Asset.js';
import { drop } from './drop.js';

export async function markDeleting(ownerId, ids) {
    await Asset.updateMany({ _id: { $in: ids } }, { status: 'deleting' });
    drop(ownerId);
  }
