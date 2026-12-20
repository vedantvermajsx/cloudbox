import Asset from '../../models/Asset.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findDeleting(limit) {
  return plain(await Asset.find({ status: 'deleting' }).limit(limit).lean());
}
