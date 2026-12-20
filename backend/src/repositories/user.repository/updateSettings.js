import User from '../../models/User.js';
import { settingsView } from '../../utils/presets.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { dropUserCache } from './shared.js';

export async function updateSettings(id, settings) {
  const user = plain(
    await User.findByIdAndUpdate(id, { $set: { settings } }, { new: true }).select('name email settings').lean(),
  );
  dropUserCache(id);
  return user && { ...user, settings: settingsView(user.settings) };
}
