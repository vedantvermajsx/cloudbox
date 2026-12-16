import Asset from '../../models/Asset.js';
import { drop } from './drop.js';

export async function deleteMany(ownerId, ids) {
    await Asset.deleteMany({ _id: { $in: ids } });
    drop(ownerId);
  }
