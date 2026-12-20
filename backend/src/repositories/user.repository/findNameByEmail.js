import User from '../../models/User.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findNameByEmail(email) {
  return plain(await User.findOne({ email }).select('name').lean());
}
