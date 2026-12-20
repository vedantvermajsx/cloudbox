import User from '../../models/User.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findByIdWithPassword(id) {
  return plain(await User.findById(id).lean());
}
