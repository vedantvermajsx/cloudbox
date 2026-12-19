import OTPRecord from '../models/OTPRecord.js';
import { plain } from '../utils/repositoryHelpers.js';
import RefreshSession from '../models/RefreshSession.js';
import { cache, tags } from '../services/cache.service.js';

/** Creates or replaces the code. Throws a duplicate-key error while a code sent after `sentBefore` still exists. */
const saveOtp = (email, purpose, fields, sentBefore) =>
    OTPRecord.updateOne({ email, purpose, sentAt: { $lt: sentBefore } }, fields, { upsert: true });

const releaseOtpCooldown = (email, purpose, hash) => OTPRecord.updateOne({ email, purpose, hash }, { sentAt: new Date(0) });

/** Retires the code itself and its cooldown. */
const retireOtp = (email, purpose, hash) => OTPRecord.updateOne({ email, purpose, hash }, { $unset: { hash: 1 }, sentAt: new Date(0) });

const live = (email, purpose) => ({ email, purpose, expiresAt: { $gt: new Date() } });

/** Atomically counts one guess. Returns { id, hash, attempts } or null if there is no live code with tries left. */
const countOtpAttempt = async (email, purpose, maxTries) => plain(await OTPRecord.findOneAndUpdate(
    { ...live(email, purpose), hash: { $exists: true }, attempts: { $lt: maxTries } }, { $inc: { attempts: 1 } }, { new: true }).lean());

const isOtpLocked = async (email, purpose, maxTries) => Boolean(await OTPRecord.exists({ ...live(email, purpose), attempts: { $gte: maxTries } }));

/** Deletes and returns the code if the hash matches. */
const takeOtp = async (email, purpose, hash) => plain(await OTPRecord.findOneAndDelete({ ...live(email, purpose), hash }).lean());

/** Removes only the code, and allows a new one straight away. */
const lockOtp = (id, hash) => OTPRecord.updateOne({ _id: id, hash }, { $unset: { hash: 1 }, sentAt: new Date(0) });

const deleteResetOtps = email => OTPRecord.deleteMany({ email, purpose: 'reset' });

const createSession = ({ id, jti, userId, remember, expiresAt }) => RefreshSession.create({ _id: id, jti, userId, remember, expiresAt });

/** Swaps jti if `oldJti` is still current. Returns the session as it was ({ userId, remember }) or null on a replayed token. */
const rotateSession = async (sid, oldJti, newJti, expiresAt) =>
    plain(await RefreshSession.findOneAndUpdate({ _id: sid, jti: oldJti }, { jti: newJti, expiresAt }).lean());

const sessionKey = sid => `session:${sid}`;

async function deleteSession(sid) {
    await RefreshSession.deleteOne({ _id: sid });
    cache.del(sessionKey(sid));
  }

/** Signs the user out everywhere. */
async function deleteUserSessions(userId) {
    await RefreshSession.deleteMany({ userId });
    cache.invalidate(tags.userSessions(userId));
  }

const SESSION_TTL = 30_000;

/** True while the session exists and belongs to userId. Runs on every authenticated request, so it is cached (positive results only). */
async function sessionBelongsTo(sid, userId) {
    const owner = await cache.wrap(sessionKey(sid), { ttl: SESSION_TTL, tags: id => [tags.userSessions(id)] },
      async () => (await RefreshSession.findById(sid).select('userId').lean())?.userId ?? null);
    return owner === String(userId);
  }

export const authRepository = {
  saveOtp,
  releaseOtpCooldown,
  retireOtp,
  countOtpAttempt,
  isOtpLocked,
  takeOtp,
  lockOtp,
  deleteResetOtps,
  createSession,
  rotateSession,
  deleteSession,
  deleteUserSessions,
  sessionBelongsTo,
};
