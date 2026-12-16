import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';

/** Names for a set of the owner's files: [{ id, originalName }]. */
export const findNames = async (ownerId, ids) => plain(await Asset.find({ _id: { $in: ids }, ownerId }).select('originalName').lean());
