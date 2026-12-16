import Asset from '../../models/Asset.js';
import { drop } from './drop.js';

/** Stores the auto-generated thumbnails. False if the file vanished meanwhile. */
export async function setVariants(ownerId, id, variants) {
    const r = await Asset.updateOne({ _id: id, status: 'ready' }, { variants });
    drop(ownerId);
    return r.matchedCount > 0;
  }
