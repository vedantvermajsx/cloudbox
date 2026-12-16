import { plain } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';

/** Full record including passwordHash. For checking the current password. Not cached. */
export const findByIdWithPassword = async id => plain(await User.findById(id).lean());
