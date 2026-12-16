import { plain } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';

/** Every row derived from a source, in any state (used when deleting). Not cached. */
export const findChildren = async sourceId => plain(await Asset.find({ sourceId }).lean());
