import ShareLink from '../../models/ShareLink.js';
import { dropSharingCache } from './shared.js';

export async function deleteOwned(ownerId, id) {
  const removed = await ShareLink.findOneAndDelete({ _id: id, ownerId });
  dropSharingCache(ownerId);
  return Boolean(removed);
}
