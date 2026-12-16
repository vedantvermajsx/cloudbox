import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';
import { drop } from './drop.js';

/** Rename / visibility. `set` and `unset` (field names) are applied together. Returns the updated file or null. */
export async function update(ownerId, id, { set = {}, unset = [] }) {
    const ops = { ...(Object.keys(set).length && { $set: set }), ...(unset.length && { $unset: Object.fromEntries(unset.map(k => [k, 1])) }) };
    const doc = plain(await Asset.findOneAndUpdate({ _id: id, ownerId, status: 'ready' }, ops, { new: true }).lean());
    drop(ownerId);
    return doc;
  }
