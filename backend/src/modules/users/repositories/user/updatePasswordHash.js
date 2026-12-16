import User from '../../models/User.js';
import { drop } from './drop.js';

export async function updatePasswordHash(id, passwordHash) {
    await User.updateOne({ _id: id }, { passwordHash });
    drop(id);
  }
