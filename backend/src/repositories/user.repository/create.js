import User from '../../models/User.js';
import { fromDoc } from '../../utils/repositoryHelpers.js';

export async function create({ email, name, passwordHash }) {
  return fromDoc(await User.create({ email, name, passwordHash }));
}
