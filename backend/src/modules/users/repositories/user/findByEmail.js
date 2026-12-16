import { plain } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';

/** Full record including passwordHash. For login and password reset. Not cached. */
export const findByEmail = async email => plain(await User.findOne({ email }).lean());
