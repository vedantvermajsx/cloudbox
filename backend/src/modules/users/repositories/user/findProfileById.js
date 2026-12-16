import { cache, tags } from '../../../cache/cache.service.js';
import { profileKey } from './profileKey.js';
import { PROFILE_TTL } from './shared.js';
import { plain } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';

/** { id, name, email } or null. Cached. */
export const findProfileById = id => cache.wrap(profileKey(id), { ttl: PROFILE_TTL, tags: [tags.userProfile(id)] },
    async () => plain(await User.findById(id).select('name email').lean()));
