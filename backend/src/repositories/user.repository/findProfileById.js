import User from '../../models/User.js';
import { cache, tags } from '../../services/cache.service.js';
import { settingsView } from '../../utils/presets.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { PROFILE_TTL, profileCacheKey } from './shared.js';

export function findProfileById(id) {
  return cache.wrap(profileCacheKey(id), { ttl: PROFILE_TTL, tags: [tags.userProfile(id)] }, async () => {
    const user = plain(await User.findById(id).select('name email settings avatar').lean());
    return user && { ...user, settings: settingsView(user.settings) };
  });
}
