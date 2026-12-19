import { cache, tags } from '../services/cache.service.js';
import { settingsView } from '../utils/presets.js';
import { plain, fromDoc } from '../utils/repositoryHelpers.js';
import User from '../models/User.js';

const profileKey = id => `user:profile:${id}`;

const PROFILE_TTL = 5 * 60_000;

/** { id, name, email, settings } or null. Cached. */
const findProfileById = id => cache.wrap(profileKey(id), { ttl: PROFILE_TTL, tags: [tags.userProfile(id)] },
    async () => {
      const u = plain(await User.findById(id).select('name email settings').lean());
      return u && { ...u, settings: settingsView(u.settings) };
    });

/** Full record including passwordHash. For login and password reset. Not cached. */
const findByEmail = async email => plain(await User.findOne({ email }).lean());

/** Full record including passwordHash. For checking the current password. Not cached. */
const findByIdWithPassword = async id => plain(await User.findById(id).lean());

/** { id, name } or null. */
const findNameByEmail = async email => plain(await User.findOne({ email }).select('name').lean());

const existsByEmail = async email => Boolean(await User.exists({ email }));

/** Throws a duplicate-key error (see isDuplicate) when the email is taken. */
const create = async ({ email, name, passwordHash }) => fromDoc(await User.create({ email, name, passwordHash }));

const drop = id => cache.invalidate(tags.userProfile(id));

/** Returns { id, name, email, settings } or null. */
async function updateName(id, name) {
    const u = plain(await User.findByIdAndUpdate(id, { name }, { new: true }).select('name email settings').lean());
    drop(id);
    return u && { ...u, settings: settingsView(u.settings) };
  }

/** Merges the given categories into the user's media settings. Returns { id, name, email, settings } or null. */
async function updateSettings(id, settings) {
    const u = plain(await User.findByIdAndUpdate(id, { $set: { settings } }, { new: true }).select('name email settings').lean());
    drop(id);
    return u && { ...u, settings: settingsView(u.settings) };
  }

async function updatePasswordHash(id, passwordHash) {
    await User.updateOne({ _id: id }, { passwordHash });
    drop(id);
  }

export const userRepository = {
  findProfileById,
  findByEmail,
  findByIdWithPassword,
  findNameByEmail,
  existsByEmail,
  create,
  updateName,
  updateSettings,
  updatePasswordHash,
};
