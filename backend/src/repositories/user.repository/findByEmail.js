import User from '../../models/User.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findByEmail(email) {
  return plain(await User.findOne({ email }).lean());
}
