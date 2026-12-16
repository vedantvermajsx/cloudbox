import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';

/** Rows whose removal was started but not finished. Used by the sweeper. */
export const findDeleting = async limit => plain(await Asset.find({ status: 'deleting' }).limit(limit).lean());
