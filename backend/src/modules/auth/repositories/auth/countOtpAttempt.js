import { plain } from '../../../../shared/repository/helpers.js';
import OTPRecord from '../../models/OTPRecord.js';
import { live } from './live.js';

/** Atomically counts one guess. Returns { id, hash, attempts } or null if there is no live code with tries left. */
export const countOtpAttempt = async (email, purpose, maxTries) => plain(await OTPRecord.findOneAndUpdate(
    { ...live(email, purpose), hash: { $exists: true }, attempts: { $lt: maxTries } }, { $inc: { attempts: 1 } }, { new: true }).lean());
