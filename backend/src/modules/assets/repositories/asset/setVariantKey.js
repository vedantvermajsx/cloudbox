import Asset from '../../models/Asset.js';
import { drop } from './drop.js';

/** Stores one auto-generated variant key (micro or thumb) on the file. False if the file vanished meanwhile. */
export async function setVariantKey(ownerId, id, name, key) {
    const r = await Asset.updateOne({ _id: id, status: 'ready' }, { $set: { [`variants.${name}`]: key } });
    drop(ownerId);
    return r.matchedCount > 0;
  }
