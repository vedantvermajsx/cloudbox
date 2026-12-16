import { plain } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';

/** { id, name } or null. */
export const findNameByEmail = async email => plain(await User.findOne({ email }).select('name').lean());
