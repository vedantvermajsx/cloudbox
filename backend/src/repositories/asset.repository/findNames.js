import Asset from '../../models/Asset.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findNames(ownerId, ids) {
  return plain(await Asset.find({ _id: { $in: ids }, ownerId }).select('originalName').lean());
}
