import Asset from '../../models/Asset.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findByIds(ownerId, ids) {
  if (!ids.length) return [];
  return plain(await Asset.find({ _id: { $in: ids }, ownerId, status: 'ready' }).lean());
}
