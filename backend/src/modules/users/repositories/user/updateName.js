import { plain } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';
import { drop } from './drop.js';

/** Returns { id, name, email } or null. */
export async function updateName(id, name) {
    const user = plain(await User.findByIdAndUpdate(id, { name }, { new: true }).select('name email').lean());
    drop(id);
    return user;
  }
