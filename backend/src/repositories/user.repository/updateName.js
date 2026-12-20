import User from '../../models/User.js';
import { settingsView } from '../../utils/presets.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { dropUserCache } from './shared.js';

export async function updateName(id, name) {
  const user = plain(await User.findByIdAndUpdate(id, { name }, { new: true }).select('name email settings avatar').lean());
  dropUserCache(id);
  return user && { ...user, settings: settingsView(user.settings) };
}
