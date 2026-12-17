import Asset from '../../models/Asset.js';
import { drop } from './drop.js';

/** Adds (or replaces) one auto-generated quality on the file, keyed by its label so a re-run stays idempotent. */
export async function addQuality(ownerId, id, quality) {
    await Asset.updateOne({ _id: id, status: 'ready' }, { $pull: { qualities: { label: quality.label } } });
    const r = await Asset.updateOne({ _id: id, status: 'ready' }, { $push: { qualities: quality } });
    drop(ownerId);
    return r.matchedCount > 0;
  }
