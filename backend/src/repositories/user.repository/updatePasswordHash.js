import User from '../../models/User.js';
import { dropUserCache } from './shared.js';

export async function updatePasswordHash(id, passwordHash) {
  await User.updateOne({ _id: id }, { passwordHash });
  dropUserCache(id);
}
