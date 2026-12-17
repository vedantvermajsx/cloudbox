import { cache, tags } from '../../../cache/cache.service.js';
import { profileKey } from './profileKey.js';
import { PROFILE_TTL } from './shared.js';
import { settingsView } from '../../../transformationService/presets.js';
import { plain } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';

/** { id, name, email, settings } or null. Cached. */
export const findProfileById = id => cache.wrap(profileKey(id), { ttl: PROFILE_TTL, tags: [tags.userProfile(id)] },
    async () => {
      const u = plain(await User.findById(id).select('name email settings').lean());
      return u && { ...u, settings: settingsView(u.settings) };
    });
