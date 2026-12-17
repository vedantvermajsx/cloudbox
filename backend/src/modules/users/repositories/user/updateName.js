import { settingsView } from '../../../transformationService/presets.js';
import { plain } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';
import { drop } from './drop.js';

/** Returns { id, name, email, settings } or null. */
export async function updateName(id, name) {
    const u = plain(await User.findByIdAndUpdate(id, { name }, { new: true }).select('name email settings').lean());
    drop(id);
    return u && { ...u, settings: settingsView(u.settings) };
  }
