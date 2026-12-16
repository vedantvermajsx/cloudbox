import Asset, { newPublicId } from '../../models/Asset.js';
import { drop } from './drop.js';

/** Gives files published before random public ids existed one. Runs at startup. */
export async function assignMissingPublicIds() {
    for (const a of await Asset.find({ visibility: 'public', publicId: null }).select('ownerId').lean()) {
      await Asset.updateOne({ _id: a._id }, { publicId: newPublicId() });
      drop(a.ownerId);
    }
  }
