import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';

/**
 * The owner's ready files for a list of ids. Used by meaning search, where the AI worker returns ranked
 * object ids and only the matching documents are hydrated (never the whole collection).
 */
export async function findByIds(ownerId, ids) {
  if (!ids.length) return [];
  return plain(await Asset.find({ _id: { $in: ids }, ownerId, status: 'ready', sourceId: { $exists: false } }).lean());
}
