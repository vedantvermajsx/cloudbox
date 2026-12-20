import User from '../../models/User.js';

export async function existsByEmail(email) {
  return Boolean(await User.exists({ email }));
}
