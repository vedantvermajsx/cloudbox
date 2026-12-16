import ShareLink from '../../models/ShareLink.js';
import { drop } from './drop.js';

/** True if a link was removed. */
export async function deleteOwned(ownerId, id) {
    const removed = await ShareLink.findOneAndDelete({ _id: id, ownerId });
    drop(ownerId);
    return Boolean(removed);
  }
