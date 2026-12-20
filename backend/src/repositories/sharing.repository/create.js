import ShareLink from '../../models/ShareLink.js';
import { fromDoc } from '../../utils/repositoryHelpers.js';
import { dropSharingCache } from './shared.js';

export async function create(data) {
  const link = fromDoc(await ShareLink.create(data));
  dropSharingCache(link.ownerId);
  return link;
}
