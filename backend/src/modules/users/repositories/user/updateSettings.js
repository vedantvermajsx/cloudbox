import { settingsView } from '../../../transformationService/presets.js';
import { plain } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';
import { drop } from './drop.js';

/** Merges the given categories into the user's media settings. Returns { id, name, email, settings } or null. */
export async function updateSettings(id, settings) {
    const u = plain(await User.findByIdAndUpdate(id, { $set: { settings } }, { new: true }).select('name email settings').lean());
    drop(id);
    return u && { ...u, settings: settingsView(u.settings) };
  }
