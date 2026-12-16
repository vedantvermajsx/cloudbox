import { plain } from '../../../../shared/repository/helpers.js';
import OTPRecord from '../../models/OTPRecord.js';
import { live } from './live.js';

/** Deletes and returns the code if the hash matches. */
export const takeOtp = async (email, purpose, hash) => plain(await OTPRecord.findOneAndDelete({ ...live(email, purpose), hash }).lean());
