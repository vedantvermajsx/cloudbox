import Asset from '../../models/Asset.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findDeletingById(ownerId, id) {
  return plain(await Asset.findOne({ _id: id, ownerId, status: 'deleting' }).lean());
}
